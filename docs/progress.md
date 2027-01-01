# Kinroot progress log

Newest first. The live progress report and work tracker are kept in the Kinroot Drive folder; this file is the repository's own record.

## 1 Jan 2027: quick picks on the shopping list

**Done**
- Migration `20270101100000_quick_picks.sql` adds `quick_picks` to `shopping_lists`, shared by the household. Null means the starting items (`DEFAULT_QUICK_PICKS` in `src/domain/shopping.ts`). It also adds the table to live sync. Apply it before publishing, because the app reads the new column.
- A tick on a pick means it's on the list; tapping it again takes it off, with Undo. Things often bought no longer repeat a quick pick.
- Minus and plus beside each item (`QuantityButtons`). Quantities such as 500g or 1 pack keep their text and a cross.
- After several quick taps the list loads again once, so items don't blink off while others save.

**Not covered**: checked in a browser only, not on a real phone.

## 31 Dec 2026: fixes from the test before launch

**Done**
- Migration `20261231100000_private_tasks_live.sql`: when a task turns private, the maker's row in `members` is touched, so other open screens load their tasks again and it leaves them at once. Live sync never tells people about a row they can no longer see.
- The roster preview adds last night's shift when saving would (a new roster that has begun, or one moved to an earlier first day).
- On Today, Now goes under a time that takes two lines.
- The Maple page is right on and after Maple's last day.

## 28 Dec 2026: private tasks

**Done**
- Migration `20261228100000_private_tasks.sql` adds `is_private` to `tasks`, with a restrictive policy so only the person who made it sees, changes, ticks or deletes it, whatever others' access. Apply it before publishing, because the app reads the new column.
- The task form has an Only me switch, off by default. It shows on new tasks and on ones the person made. Private tasks have a lock on Family and Today.

**Not covered**: checked in a browser only, not on a real phone.

## 28 Dec 2026: public pages and store text

**Done**
- The home page can be found in search. `/maple-alternative` and `/shift-pay-australia` are new public pages in `landing/`, built as plain HTML by `scripts/landing-pages.mjs`. Every other page keeps `noindex`.
- `scripts/check-search.mjs` runs in every web build: lengths, tags, structured data, links, store text and claims such as ratings or prices.
- Store text is in `docs/aso-metadata.md`.
- The support email comes from `EXPO_PUBLIC_SUPPORT_EMAIL`, with hello@gurkstudio.com.au until it's set. No personal address is left in the app.

**Later**: after 31 January 2027, take the launch offer out of `landing/` and the store text.

## 27 Dec 2026: steps, tiles, faces and rings

**Done**
- Migration `20261227140000_plan_steps.sql` adds `steps` to `events` and `activities`, and `plan_checks` for the ticks of each day. Apply it before publishing, because the app reads the new columns. People on a plan and its editors tick; ticks go with the plan. `src/domain/planSteps.ts` has the same rules.
- `TimelineList` has the start times down the left (`planTimeParts`) and ticks what is over. With text at 130% or larger the times go back inside the cards, and tiles stack in one column.
- `Tile` and `Tiles` are shared by Today (`GlanceTiles`), Family (`FamilyTiles`) and Work (`WorkTiles`). Tiles for a list on the same page scroll to it (`PageSection` and `useShowSection` in `src/lib/revealError.tsx`). They replace the shopping card on Family, and the hours and next up cards on Work.
- `FaceSwitcher` replaces the name buttons for Whose plans. `ProgressRing` is drawn with plain views, so it needs no new package.

**Not covered**: steps inside tasks. Checked in a browser only, not on a real phone.

## 27 Dec 2026: soft cards

**Done**
- Today opens with a greeting that counts what is still to come (`greetingParts` in `src/domain/brief.ts`), a date card with the person's own next plans (`stillToCome` in `src/domain/timeline.ts`), and two tiles: hours this week and the next shift, or tasks and shopping for people without a job. These are always about today and strictly personal.
- The week is a row of round day buttons (`WeekStrip`). Another day, or a week, has its brief under the buttons. Every brief is one sentence with the rest behind "Full brief", which replaces folding it away.
- Plans on Today, the work log and family activities are soft cards with a coloured edge and faces (`SoftCard`). Small text on them uses `softMuted`, `softPrimary` or `softSuccess`; tests check every colour in light and dark.
- Plans shows each plan's monthly and yearly price side by side (`PriceCards`).

**Not covered**: checked in a browser only, not on a real phone.

## 26 Dec 2026: rotating rosters, new headline, free offer date

**Done**
- Migration `20261227110000_rotating_rosters.sql` adds `roster` to `regular_shifts`: one letter a day (D, A, N, or O for off), repeating from `starts_on`, 2 to 56 days. Day shifts use the row's own times; afternoons and nights have their own columns. `fill_regular_shift` still makes ordinary `work_entries`. Apply it before publishing, because the app reads the new columns.
- Before saving, the form shows the next month, hours and pay for one rotation and for 4 weeks (pay with Plus), and the days everyone who works is off (`src/domain/daysOff.ts`). Family has the same list for the next 4 weeks. It stops at each person's last known shift and only uses work times the person may see.
- The welcome page leads with "Your shifts, your pay and the kids’ day, in one plan." and a sample day. Its take-home pay comes from `tax.ts`.
- Welcome, Plans and Me show when the launch offer ends. What stays free is read from `PLAN_COMPARISON`, so it follows the plan rules.

**Not covered**: more than one time for the same kind of shift in a roster, and two people's rosters side by side.

## 25 Dec 2026: regular shifts, days off and holidays

**Done**
- Migration `20261224120000_regular_shifts_and_time_off.sql` adds `regular_shifts` and `time_off`. The database makes ordinary `work_entries` from a regular shift for the next 364 days, so the timeline, brief, pay and sleep times read them as before. `top_up_shifts()` runs once a day when anyone in the household opens the app. Apply it before publishing, because the app reads the new columns.
- One shift can be changed or deleted by itself. A later change to the regular shift counts from today and leaves past shifts, changed ones and deleted days alone.
- Time off sets `work_entries.off` instead of deleting, so cancelling brings the shifts back. The family gets names and dates from `household_time_off`, never whether it's paid.
- Paid leave and paid public holidays off count at the base rate from employers only, with no extra rates or leave loading.

**Not covered**: leave balances, leave loading, and time off for one job but not another (open the shift and tap "I'm working this shift").

## 25 Dec 2026: afternoon shift loading

**Done**
- Hourly jobs can turn on afternoon shift loading under Extra rates. It starts at 1.15 and pays the whole of a Monday to Friday shift that finishes after 6 pm and by midnight; the rate and both times can be changed. Off for every job until its owner turns it on.
- Migration `20261224110000_afternoon_loading.sql` adds the `afternoon` kind and the two times. The app reads the new columns, so apply it before publishing.
- Awards differ. On fairwork.gov.au, the SCHADS Award pays 12.5% for the whole shift when it finishes after 8 pm and by midnight; the Nurses Award pays 12.5% when it starts from noon and finishes after 6 pm.

## 24 Dec 2026: rideshare, delivery and freelance jobs

**Done**
- The job form asks what kind of work it is: employer, rideshare, delivery, freelance or client. Migration `20261224100000_kinds_of_client_work.sql` adds `jobs.work_type`; the last four stay `kind = 'client'`, so tax treats them as self-employed.
- App work (rideshare and delivery) starts as "Different each time": a `fixed_per_job` job with no price, whose entries hold what was earned. "Copy last week" leaves those earnings out.
- A GST note under the Australian tax estimate for rideshare drivers, checked on ato.gov.au.

**Not covered**: logging costs such as fuel or kilometres per shift. They go in as one deductions figure for the year.

## 24 Dec 2026: eleven holes and improvements

**Done**
- Leave household, sign out on this device only, and "Sign out on every device", all under Me.
- Jobs, pay and My Health move with the person to their next household, and outlive a deleted one.
- Own items people see whole-household events, the steps they help with, and the names on their plans.
- A second person saving the same plan is asked before replacing the first. This replaces "the last save wins" below.
- Routine edits keep today's ticks. One Save covers both reminders. Better starting times, and Birthday can be undone.
- Add pages opened by a link say when someone can't use them.

**Not checked**: a real phone, or the real Supabase project.

## 24 Dec 2026: help and first-time setup

**Done**
- Help page (`src/app/help.tsx`, words in `src/domain/help.ts`). It also opens signed out, for people who can't sign in. Its contact form opens the person's email app, so it needs no server; messages go to `SUPPORT_EMAIL` in `src/lib/links.ts` until Kinroot has its own site.
- Quick tour over the real tabs (`src/domain/tour.ts`). The open tab decides the step, and tabs a person can't see are left out. It starts after making or joining a household, and from Help.
- "Get started" list on Today (`src/domain/getStarted.ts`). What someone skips is saved on that device only.
- Household setup saves the country through `create_household`, which already took one, so there is no migration.

**Not covered**
- Changing a household's country or state after setup. Me > Location and currency changes only that person's own income view.
- Public holidays outside Australia.

## 24 Dec 2026: bugs from the test report

**Done**
- The offline cache keeps Maps and Sets, so the app opens again after work is logged. Old caches are dropped once.
- A failed sign-in check shows "Can't load your household" instead of the set-up page.
- Routines and pay rates save through `save_routine` and `save_rate_rules`, one transaction each. Migration `20261224070000_save_together.sql`, with SQL tests. The app needs this migration to save them.
- Each live updates channel has its own name, so opening the tabs twice no longer crashes.
- `useToday()` moves Today, Work, Family, the brief and the health windows on when the day changes.
- The report's seven smaller bugs. Migration `20261224080000_removed_people.sql` runs the clean-up from `20261224010000` when someone is archived too, and hides their own routines and activities.
- `npm run build:web` also writes `dist/404.html`, a copy of the app, because pages such as `/event/123` have no file of their own. The web host must serve it for unknown pages.

## 24 Dec 2026: My Health

**Done**
- Health tab for adults: workout gaps (B16), weekly workouts, energy tap, habits (N27) and the sleep window (N26, Plus). Migration `20261224040000_health.sql`, with SQL tests that nobody else, the primary holder included, can read or change any of it.
- The person agrees before anything is saved, and can delete it all from the tab.
- Steps, sleep and active minutes from Apple Health and Health Connect (B42, Pro), read on the phone only. Checked with stand-in data; not yet run on a phone.
- Family challenges on active minutes (B43, Pro to start). Migration `20261224050000_family_challenges.sql`, with SQL tests.

**Not covered**
- Nap times: routine steps have no end time, so a nap doesn't count as a gap.
- Quiet times are worked out by the app for the next 14 days, so muting stops if the app isn't opened for longer than that.

**Next**
- The privacy policy page needs to say that Kinroot saves health information, before this goes to the stores.
- Make a new Android build and test Health Connect on a real phone. iPhone needs the Apple Developer Program. See [setup.md](setup.md).

## 24 Dec 2026: Activity reminders

**Done**
- Yes or no, and minutes before, on events, activities and tasks with a time. The maker's choice is the start for everyone on it; each person can change their own, also on plans they can only view. Migration `20261224030000_activity_reminders.sql`, with SQL tests.
- Me has a switch for all activity reminders and the usual time before (15 minutes to begin with).

**Next**
- Try them on real phones: scheduling is tested in code only.
- Work shifts and routine steps have no reminders yet.

## 23 Dec 2026: Family tasks

**Done**
- Tasks for one or more people, on the Family tab: title, date, time, notes, one tick for everyone. Migration `20261223100000_tasks.sql`, with SQL tests for who sees, ticks, changes and is notified.
- Assigned tasks show in each person's day and week brief on every plan. Late and undated ones show under today.
- Notifications: a "New for you" card on Today, and server push through Expo.

**Next**
- Push keys (Firebase for Android, Apple for iPhone) and a test on real phones. See [setup.md](setup.md).

## 23 Dec 2026: Taxable income, tax and income after tax

**Done**
- The Work tab's income card shows gross income, estimated taxable income, tax and income after tax for the full tax year, carrying on the weekly average of the work logged this tax year. Archived jobs still count.
- Australia: 2026-27 resident rates, low income tax offset, Medicare levy and the A$1,000 standard deduction, from the ATO. The levy uses the 2025-26 low-income threshold, because the ATO hasn't published the 2026-27 one.
- United States: 2026 and 2027 federal income tax, Social Security, Medicare and self-employment tax, from the IRS and SSA. State and local tax isn't included.
- Other countries show gross income only.
- Me has location and currency choices. They, and the tax details, are saved on the device, not in the database. Changing currency doesn't convert amounts.

**Next**
- Update the Medicare levy threshold when it's published, and add 2027-28 Australian rates before 1 July 2027.

## 23 Dec 2026: Merged, review fixes, launch offer, promo codes and yearly plans

**Done**
- Pull requests #2 to #11 merged into main at Shasank's request, in order, each with green checks.
- Review fixes (#12): removed members can rejoin; Family plan groups can be read by their owner and members; the Free dependent limit also applies when a removed dependent is brought back.
- Launch offer: every feature free for everyone until the end of 31 Jan 2027 (Sydney), set in `app_settings` and shown on the Me tab.
- Promo codes for 100 early testers: Pro from the end of the offer until 30 April 2027 (decided 1 Jan 2027), one use each and one per person, stored only as hashes. A redeem box is on Me > Your plan. The codes themselves are in the work tracker's Promo codes tab, not in the repository.
- Yearly plans: Plus A$24.99 / US$17.99, Pro A$74.99 / US$44.99, Family A$89.99 / US$71.99. The Me tab switches between monthly and yearly prices and shows the saving.
- A person's plan is now the best of the launch offer, their subscription, a promo code and a Family plan, worked out on the server (`my_plan()`).

**Next**
- Shasank's accounts: Supabase first, then Expo, RevenueCat and Google Cloud (see the setup guide in the progress report).

## 23 Dec 2026: Public holiday dates

**Done**
- Public holidays (D1): migration `20261223040000_public_holidays.sql` loads every state's and territory's 2026 and 2027 public holidays from the Fair Work Ombudsman's lists, including additional days when a holiday falls on a weekend. The income estimate now pays holiday rates for real households, not just the sample.
- Left out on purpose, because the estimate pays the holiday rate for the whole day: evening-only holidays (Christmas Eve and New Year's Eve in NT, QLD and SA), holidays for part of a state (Royal Queensland Show, and the Hobart Regatta, Hobart Show and Recreation Day in Tasmania), Easter Tuesday in Tasmania, and Victoria's 2027 AFL Grand Final Friday, which isn't set yet.
- SQL tests check the data loads for all 8 states and territories.

**Next**
- Add 2028 in a new migration once Fair Work publishes it, and the 2027 AFL Grand Final Friday once it's set.

## 23 Dec 2026: Phone calendars

**Done**
- Phone calendars (rest of M3, Apple part): in Me, "Show my phone calendars" asks the phone for calendar access, then lists every calendar on the phone (iCloud, and any Google, Outlook or Exchange account added to the phone) to tick. Ticked calendars' events show on the Today timeline and in the brief as "Your calendar".
- Phone events are read on the phone, shown only to the person on it, never uploaded, and not kept in the offline cache. The choice of calendars is saved on the phone and cleared on sign-out.
- This also covers Google Calendar for anyone who has their Google account on their phone. A direct Google connection (for the web app) still needs a Google Cloud project.
- Tests: 107 Jest tests.

**Next**
- Items left need accounts: server push (Expo), direct Google Calendar (Google Cloud), plans and trials (RevenueCat). Public holiday data (D1) and the app icon can be done without one.

## 23 Dec 2026: Offline mode

**Done**
- Offline mode (rest of F8): the app saves the household data it has loaded on the phone for up to 7 days and shows it when there's no connection. A note at the top of each screen says when the phone is offline and how many changes are waiting.
- Changes made offline wait and send when the connection is back, while the app stays open. Shopping items you add and routine and shopping ticks show straight away; new shopping items say "Waiting to save" until they're saved.
- Clashes: the last save wins. Shopping ticks and routine ticks are stored per item and per day, so two people ticking at once never clash. Field-level merging and shift clash warnings stay in N29 (Wave 3).
- Saved data is matched to the signed-in person and wiped on sign-out, or when someone else signs in on the same phone. Sample mode keeps everything in memory.
- Tests: 104 Jest tests.

**Next**
- Server push notifications (F9), Apple calendar on the phone (rest of M3), plans and trials (P1, P2).

## 23 Dec 2026: Morning brief

**Done**
- Morning brief (M4) at the top of Today, built on the phone from the household's own data, so it needs no server job and works without a connection to the brief service. Free shows your work and the household's plans. Plus and Pro add who you are helping (activities and routine steps), birthdays and events this week, income so far this pay period, and the shopping list count.
- Phone reminders: local notifications for the next 8 days at each person's brief time (default 6:00 am), rescheduled whenever plans or settings change. Only Kinroot's own brief notifications are replaced.
- Evening look at tomorrow (N3, folded into M4): an optional evening time in Me. Migration `20261223030000_evening_brief.sql` adds `members.evening_brief_time`.
- Me tab: turn reminders on or off, set the morning time and the optional evening time (typed like "6:30 am" or "18:30"). Saving asks the phone for permission to notify; if it is blocked, the brief still shows on Today. The web shows the brief on Today only.
- Tests: 101 Jest tests and an SQL check that people set their own brief times.

**Next**
- Push notifications from the server (F9) for helper and birthday reminders, which need an Expo account and push keys.
- Offline mode and conflict rules for live sync (rest of F8).

## 23 Dec 2026: Birthdays, shopping list and live sync

**Done**
- Birthdays and yearly events (M11): the Family tab's Coming up card lists the next 30 days with ages and a countdown, highlighted from a week ahead (or each event's own reminder setting). Birthdays come from members' details and from birthday events.
- Shared shopping list (M12): type "2 milk" or "eggs x2" to add with a quantity; items group by aisle in store order (guessed from the name); tick items into the trolley, see who added each one, remove items, and clear ticked items.
- Live sync (part of F8): `src/data/live.ts` subscribes to Supabase Realtime for the household and reloads the matching screens when anyone changes shopping, routines, ticks, events, activities, members or work times.
- Tests: 82 Jest tests.

**Next**
- Morning brief (M4), with push notifications (F9) so helpers and birthdays get reminders.
- Offline mode and conflict rules for live sync (rest of F8).

## 23 Dec 2026: Kids' schedules and routines

**Done**
- Schedules (M9): activities for any dependent (title, place, first date, times, repeat, notes) with the adult or teen who helps. They show on the Today timeline as "Mia: Swimming · Priya helps" and appear in both people's filtered view.
- Routines (M10): checklists for any dependent on chosen days, each step with an optional time and helper. The Family tab shows today's routines with ticks that save straight away; ticks are per day.
- Adults manage routines and activities; teens with a login can add their own activities and tick steps.
- Migration `20261223020000_same_household.sql`: activities, routines, steps, ticks and events can only name people in their own household. Its SQL test caught and fixed an ambiguous column before it shipped.
- Tests: 76 Jest tests and extended SQL tests.

**Next**
- Birthdays and yearly events with reminders (M11) and the shared shopping list (M12).
- Helper reminders arrive with push notifications (F9).

## 23 Dec 2026: Income estimate

**Done**
- Hourly jobs take optional extra rates as multipliers: Saturday, Sunday, night (with its hours), public holiday and overtime after a number of hours a day.
- `src/domain/pay.ts` estimates pay minute by minute at the highest rate that applies (penalties are not stacked), adds overtime past the daily limit, and spreads unpaid breaks evenly. Day-rate and fixed-price work pays its amount.
- Work tab (Plus and above): estimates for each entry, today, this week and each job's pay period, labelled as estimates before tax. Free shows a Plus badge.
- Tests: 67 Jest tests, including weekday, weekend, night, holiday and overtime cases.

**Next**
- Kids' schedules with helpers and routines for any dependent (M9, M10).
- Load public holiday dates for each state into the `public_holidays` table; until then only the sample shows holiday rates.

## 23 Dec 2026: Jobs, work log and hours

**Done**
- Jobs and clients (M5): employer or client, paid hourly, by day rate or a fixed price per job, with a weekly, fortnightly or monthly pay period and a colour. Free allows 1, Plus 5, Pro unlimited, checked in the app and the database. Archiving hides a job and keeps its work.
- Work log (M6): any number of entries a day across jobs, with kind (shift, site visit, client hours), unpaid break, an amount for fixed-price and day-rate work, notes, and planned or worked. An end time before the start counts as the next day.
- Copy last week: one tap copies last week's entries into an empty week as planned.
- Hours summary (M7): hours today, this week and in each job's current pay period.
- Tests: 59 Jest tests, including pay periods, hours with breaks, overnight shifts and job limits.

**Next**
- Income estimator (M8): pay from rates, weekend, night and public holiday rules.

## 23 Dec 2026: Kinroot calendar and household timeline

**Done**
- Today tab shows the household timeline for a day or a week (weeks start on Monday), with earlier and later buttons and a filter for one person.
- The timeline merges Kinroot calendar events, each adult's work times (from `household_busy_blocks`, no job names or pay) and birthdays with ages.
- Kinroot calendar: adults add, edit and delete events: title, kind (event, school or daycare, gathering, birthday), date, all day or start and end times, repeats, who it is for and a reminder.
- Repeats use a small part of the iCalendar RRULE format (daily, weekly on chosen days, monthly, yearly, every n, until, count), so they can sync with Google and Apple calendars later.
- Tests: 43 Jest tests, including repeats across months and leap years, timeline order and grouping, and the event form; SQL tests for who can read and change events.

**Next**
- Jobs and the work log (M5, M6), then hours and income (M7, M8).
- Viewing Google and Apple calendars (rest of M3) needs a Google Cloud project; Apple works through the phone's calendar.

**Merged**
- Pull request #1, the app foundation, merged into main on 23 Dec 2026 after its checks passed.

## 23 Dec 2026: Sign-in, onboarding and household members

**Done**
- Sign-in with a 6-digit code by email (no passwords), using Supabase Auth.
- Onboarding: start a household (name, your name, state for public holidays) or join one with an 8-character invite code.
- Family tab lists the real household. Adults add kids, teens, pets and others, edit name, kind, colour and birthday, and remove people. Adults and teens get invite codes; a teen's code links to their existing profile.
- Me tab shows who is signed in, with sign out, and the brief time.
- Data layer: one `HouseholdRepo` interface with a Supabase version and an in-memory sample version, used through React Query hooks.
- Migration `20261223010000_member_guards.sql`: members cannot move household, link a login by editing, or become adults; only adults change someone's kind or remove them.
- Tests: 26 Jest tests and extended SQL tests.

**Next**
- Kinroot calendar and the household timeline (M2, M3).


## 23 Dec 2026: Foundation

**Done**
- Expo SDK 58 app with Expo Router and TypeScript, running on phone and web from one codebase.
- Five tabs (Today, Work, Family, Health, Me), with a left sidebar on wide web screens.
- Theme from the screen designs: teal `#0F766E`, Space Grotesk headings, Inter body, light and dark.
- Screens show sample data until Supabase settings are added.
- Supabase migration `20261223000000_foundation.sql`: 24 tables, row-level security on all of them, plan limits, onboarding functions (`create_household`, `join_household`) and a privacy-safe `household_busy_blocks` view of work times.
- Tests: 13 Jest tests (plans, members, settings) and SQL tests for household isolation, private work data, invites and plan limits.
- CI on GitHub Actions for app checks and database tests.

**Next**
- Sign-in and onboarding (email, Google, Apple) and household setup.
- First-release features in order: members and roles, Kinroot calendar and timeline, jobs and work log, hours and income, kids' schedules and routines, birthdays, shopping list, morning brief.

**Needs from Shasank**
- A Supabase project (see [setup.md](setup.md)) to apply the migration and try real sign-in.
- A Kinroot app icon and splash image; the ones in assets/images are Expo placeholders.
