# Architecture

Kinroot follows the Kinroot system design doc. This page records how the code is laid out and the rules it keeps.

## App

- **Routing**: Expo Router, file-based, in `src/app`. The `(tabs)` group holds Today (index), Work, Family, Health and Me. On screens 1024 px and wider the tabs move to a left sidebar.
- **Theme**: `src/theme/tokens.ts` holds colours, spacing, radii and the type scale; `useTheme()` picks light or dark from the phone setting.
- **Data**: `src/lib/supabase.ts` creates one Supabase client from `EXPO_PUBLIC_` settings, or `null` when they are missing, so screens fall back to sample data.
- **Rules without UI** live in `src/domain` and have unit tests.
- **Offline**: `src/data/RepoProvider.tsx` saves successful React Query loads to AsyncStorage (`@tanstack/react-query-persist-client`) for 7 days, keyed to the signed-in person and cleared on sign-out. `src/lib/online.ts` feeds NetInfo into React Query's online state, so saves made offline pause and resume. The rule for clashes is last save wins (`src/data/offline.ts`); ticks are per item and day, so they don't clash.
- **Phone calendars**: `src/lib/phoneCalendar.ts` reads the phone's calendars with expo-calendar (read only). `src/domain/phoneCalendar.ts` turns events into timeline items of kind `phone` for the signed-in person. They are merged in `useTimeline`, never sent to Supabase and left out of the offline cache.
- **Morning brief**: `src/domain/brief.ts` builds the brief from the day's timeline, routines, the person's work, income, birthdays and shopping, and plans the phone notifications. `src/data/brief.ts` gathers that data for today and the next 7 days; `src/lib/notifications.ts` schedules local notifications (identifiers start with `kinroot-brief-`, so other notifications are never touched). The `briefs` table stays for a later server-sent brief.

## Database

All tables live in Postgres on Supabase and every table has row-level security.

| Data | Who can read | Who can change |
| --- | --- | --- |
| Household, members, routines, activities, events | Everyone in the household | Adults; teens change rows about themselves |
| Shopping items, routine ticks | Everyone in the household | Everyone in the household with a login |
| Jobs, pay rates, work entries | Only the adult they belong to | Only that adult |
| Work times on the timeline | Everyone in the household, through `household_busy_blocks()` (times and colour only) | Nobody directly |
| Calendar connections and tokens | Owner (tokens: server only) | Owner |
| Subscriptions, Family plan | The person themselves | Server only (RevenueCat webhook) |

Plan limits are enforced twice: in the app (`src/domain/plans.ts`) for a friendly message, and in the database (`plan_limits` table and triggers) so they hold even if the app is bypassed. A Jest test keeps the two in step.

Later migrations add the tables for later features (job costs, invoices, chores, fitness, and the tax helper in version 2).
