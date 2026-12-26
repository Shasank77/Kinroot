# Architecture

Kinroot follows the Kinroot system design doc. This page records how the code is laid out and the rules it keeps.

## App

- **Routing**: Expo Router, file-based, in `src/app`. The `(tabs)` group holds Today (index), Work, Family, Health and Me. My Health is for adults, family challenges are for everyone, and `visibleTabs()` in `src/domain/access.ts` hides Work or Family for someone given no access to them (the primary account holder sees every tab). On screens 1024 px and wider the tabs move to a left sidebar.
- **Theme**: `src/theme/tokens.ts` holds colours, spacing, radii and the type scale; `useTheme()` picks light or dark from the phone setting. Use `primaryFill` and `dangerFill` behind white text, and `textOn(colour)` for text on a person's colour.
- **Dates and times**: use `DateField` and `TimeField` from `src/components/ui`. They use the phone's picker (`DateTimeFields.tsx`) or the browser's (`DateTimeFields.web.tsx`), and keep values as `YYYY-MM-DD` and `HH:MM`. On the web, mark a chosen option with `aria-checked`, because react-native-web ignores `accessibilityState`.
- **Forms**: call `useUnsavedGuard(draft)` in the form and `finishForm('Dinner saved')` after saving or deleting (`src/lib/leaveForm.ts`), not `router.back()`. Show errors with `ErrorText`. Wrap add pages in `NeedsAccess` (`src/components/NoAccess.tsx`), because a link can open them for anyone.
- **Two people editing**: forms for shared plans keep their values in `useDraft(initial, version)` and save with `saveEdit()`. The save carries the `updated_at` the form was filled in from. If the row has changed since, `src/data/hooks.ts` compares what the form shows, and only asks the person when those parts differ.
- **Data**: `src/lib/supabase.ts` creates one Supabase client from `EXPO_PUBLIC_` settings, or `null` when they are missing, so screens fall back to sample data.
- **Rules without UI** live in `src/domain` and have unit tests.
- **Search engines**: every web page carries `noindex` from `src/app/+html.tsx`, because the app is private. Kinroot's public page will be on its own domain later. Don't block pages in `public/robots.txt`, or search engines can't see the `noindex`.
- **Offline**: `src/data/RepoProvider.tsx` saves successful React Query loads to AsyncStorage (`@tanstack/react-query-persist-client`) for 7 days, keyed to the signed-in person and cleared on sign-out. `src/lib/online.ts` feeds NetInfo into React Query's online state, so saves made offline pause and resume. The second person to save the same plan is asked before replacing the first; ticks are per item and day, so they don't clash.
- **Phone calendars**: `src/lib/phoneCalendar.ts` reads the phone's calendars with expo-calendar (read only). `src/domain/phoneCalendar.ts` turns events into timeline items of kind `phone` for the signed-in person. They are merged in `useTimeline`, never sent to Supabase and left out of the offline cache.
- **Tax estimate**: `src/domain/tax.ts` holds the Australian and US rates by tax year and works out taxable income, tax and after-tax income from logged pay. Add new rates there each year (Australia by 1 July, US by 1 January). Location, currency and tax details are in `src/domain/moneySettings.ts`, saved on the device by `src/lib/moneySettings.ts` and cleared on sign-out.
- **Tasks and routines on Today**: `src/domain/familyPlans.ts` adds them to the timeline on the Today page only. `useTimeline` leaves them out, because reminders, workout gaps and the next-shift card read it too.
- **Steps inside plans**: `events.steps` and `activities.steps` hold what to tick off, and `plan_checks` holds the ticks by the day the plan starts, so a repeating plan starts fresh. A tick is stored with the step's words, so renaming a step clears it. `src/domain/planSteps.ts` decides who ticks, and `private.ticks_plan()` holds the same rule.
- **Morning brief**: `src/domain/brief.ts` builds the brief from the day's timeline, routines, the person's work, income, birthdays and shopping, and plans the phone notifications. `src/data/brief.ts` gathers that data for the greeting at the top of Today, for the day or week picked under it, and for today and the next 7 days for notifications; `src/lib/notifications.ts` schedules local notifications (identifiers start with `kinroot-brief-`, so other notifications are never touched). The `briefs` table stays for a later server-sent brief.
- **My Health**: `src/domain/health.ts` finds workout gaps (`findWorkoutGaps`) and sleep windows (`sleepWindows`) on the device from the person's timeline, routines and shifts. Workouts are merged into that person's own timeline in `useTimeline` as kind `workout`. With muting on, `useSyncQuietWindows` saves the next 14 sleep windows to `quiet_windows`, `private.push_notification()` sends nothing during them, and `muteDuringSleep` moves the phone's own brief reminders.
- **Phone health**: `src/lib/phoneHealth` reads steps, sleep and active minutes. `source.ios.ts` uses Apple Health, `source.android.ts` uses Health Connect, and `source.ts` stands in on the web. The native packages load only when used, so the app still opens in Expo Go and older builds. Query keys start with `phone`, so nothing read is kept in the offline cache or sent to Supabase.
- **Family challenges**: `src/domain/challenges.ts` adds up `challenge_minutes`. On a day with typed minutes and minutes from the phone, the larger counts. `useSyncChallengeMinutes` sends the person's own minutes for yesterday and today through `set_auto_minutes`, only on a phone and only after they turn it on.
- **Activity reminders**: `src/domain/reminders.ts` decides who is reminded and when, for events, activities and tasks with a time. The person's own choice (`activity_reminders`) wins, then what the plan's maker chose (`remind`, `remind_minutes` on the plan), then on for one-off plans and off for repeating ones. `src/data/reminders.ts` keeps the next 14 days scheduled on the phone, at most 40 at once because iPhones hold 64 waiting notifications per app (identifiers start with `kinroot-activity-`). They move along each time the app is opened, need no push server, and are cleared on sign-out.
- **Tasks and push**: assigning a task writes a row in `notifications` for each newly assigned person with a sign-in (`private.notify_task_people()`), and `private.push_notification()` sends it to their registered `devices` through Expo's push service with pg_net. The task's title and due time pass through Expo, Apple and Google to reach the phone. `src/lib/push.ts` registers the phone and takes it off the list on sign-out; `NoticesCard` shows unread notifications on Today, with or without push.

## Database

All tables live in Postgres on Supabase and every table has row-level security.

Each household has a **primary account holder** (the adult who made it, until they hand it to another adult). They decide what each member with a sign-in can see and change, area by area, under Me > Manage users; Kinroot never uses ages for this. The levels are **No access**, **Own only**, **View** and **Edit**, each including the ones before it, stored on `members` as `can_calendar`, `can_schedules` (activities), `can_routines`, `can_tasks`, `can_shopping`, `can_work_times` and `can_people`. Policies check them with `private.can(household, area, level)`, and the app with `can(member, area, level)` in `src/domain/access.ts`. The primary holder always has everything.

**Leaving**: `leave_household()` lets an adult leave; the primary holder's role passes on, and the last adult's household is deleted. Jobs, pay, work logs and My Health belong to the person: `private.bring_own_things()` moves them to the next household they join or start. If their household is deleted first, `private.keep_own_things()` holds them in an empty household with only that person, archived. People who can't see everyone's details get the names on their own plans from `people_on_my_plans()`.

**Full**, **Family** and **Own items** are starting points that fill in every area, and an invite carries one of them. `members.access` records the last one chosen, so it isn't what a person can do: use the levels.

| Data | Who can read | Who can change |
| --- | --- | --- |
| Household name | Everyone in the household | People: Edit; only the primary holder deletes it |
| Members | People: View; everyone sees themselves | People: Edit; everyone changes their own details |
| Events | Calendar: View; Own only sees events they're in and ones with nobody picked, which are for the whole household | Calendar: Edit |
| Activities | Activities: View; Own only sees theirs and ones they help with | Activities: Edit |
| Routines | Routines: View; Own only sees theirs and steps they help with | Routines: Edit; ticking also by the person and the helper |
| Permissions, primary holder | As members | Only the primary holder (`transfer_primary()` hands the role on) |
| Shopping | Shopping: View | Shopping: Edit |
| Tasks | Tasks: View; anyone assigned a task, at every level | Tasks: Edit; anyone keeps tasks only for themselves, and people assigned can tick (`private.sees_tasks()`, `private.edits_tasks()`) |
| Activity reminders | Only the person they belong to | Only that person. The plan's own starting reminder follows the plan's rules |
| Jobs, pay rates, work entries | Only the person they belong to | Only that person |
| My Health: settings, workouts, energy, habits, quiet times | Only the person they belong to, never the primary holder | Only that person, adults only. Nothing saves until they turn My Health on (`health_settings`), and deleting that row deletes the rest |
| Family challenges and minutes | The household | Edit for activities, plus Pro to start one. Anyone adds and removes their own minutes. Minutes from a phone need My Health on, and go when it is deleted |
| Work times on the timeline | Work times: View, through `household_busy_blocks()` (times and colour only); Own only sees their own; None hides the Work tab and blocks adding or changing jobs and work entries | Nobody directly |
| Invites | Whoever made it, and the primary holder | People: Edit, never giving more than they have, while the plan has room (`private.no_room_reason()`, checked again on joining): 4 adults on Free, Plus and Pro, no limit on the Family plan or during the launch offer, and on Free 2 kids and teens within its 3 dependents; only the primary holder invites with full access. An invite can carry an email address, and `my_invites()` shows it to whoever signs in with that address |
| Calendar connections and tokens | Owner (tokens: server only) | Owner |
| Subscriptions, Family plan | The person themselves | Server only (RevenueCat webhook) |

When someone deletes their account (`delete_my_account()`), their own data and place go at once. If they're the primary holder, the role passes to another adult (one with full access first); with no other adult, the whole household is deleted.

Kinroot has no passwords: a trigger on `auth.users` clears any password set before the email address was proven (`private.clear_unproven_password()`). People with a sign-in are removed by archiving, which ends their access at once and keeps their own jobs and pay for them; only `delete_my_account()` deletes those. Removing someone, or changing their permissions, cancels the unused invites they made (`private.cancel_members_invites()`). Invite codes, their maker and their 7 days are set in `private.guard_invite()`, whatever the app sends. `join_household()` returns null for a wrong code, so the try is counted (10 a day). The `anon` role has no rights on tables, so a new table needs no extra step for signed-out visitors, but always needs row-level security: a test fails without it.

Plan limits are enforced twice: in the app (`src/domain/plans.ts`) for a friendly message, and in the database (`plan_limits` table and triggers) so they hold even if the app is bypassed. A Jest test keeps the two in step.

Later migrations add the tables for later features (job costs, invoices, chores, and the tax helper in version 2).
