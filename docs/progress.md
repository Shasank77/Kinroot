# Kinroot progress log

Newest first. The live progress report and work tracker are kept in the Kinroot Drive folder; this file is the repository's own record.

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
