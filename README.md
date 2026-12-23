# Kinroot

Kinroot keeps a household's day in one place: everyone's work (any number of jobs or clients a day), the people and pets they look after, the shared calendar, routines, birthdays, shopping, and a morning brief at 6 am.

One Expo (React Native) codebase runs on iPhone, Android and the web, with Supabase for sign-in, the database and live sync.

## Status

Building the first release. Progress is logged in [docs/progress.md](docs/progress.md) and [CHANGELOG.md](CHANGELOG.md).

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Expo SDK 58, Expo Router, TypeScript, React Native Web |
| Backend | Supabase (Postgres with row-level security, Auth, Realtime, Edge Functions) |
| Fonts and theme | Space Grotesk headings, Inter body, teal `#0F766E` |
| Tests | Jest (`jest-expo`) for app logic; SQL tests for the schema and security rules |
| CI | GitHub Actions: types, lint, tests, web build, database tests |

## Project layout

```
src/
  app/            Screens (Expo Router). (tabs)/ holds Today, Work, Family, Health, Me
  components/     Shared building blocks (ui/) and feature pieces (members/)
  data/           Data access: Supabase and sample versions behind one interface, React Query hooks
  domain/         App rules with no UI: plans and limits, member kinds, input checks
  lib/            Supabase client, sign-in, environment settings
  theme/          Colours, spacing, type scale, light and dark themes
supabase/
  migrations/     Database schema, security rules and functions, as SQL
  tests/          Row-level security and plan-limit tests
docs/             Setup, architecture and progress notes
```

## Run it

You need Node.js 22.

```bash
npm install
cp .env.example .env    # optional: add your Supabase settings
npm start               # then press a (Android), i (iPhone) or w (web)
```

Without Supabase settings the app opens on the welcome page, where Look around with sample data shows every screen.

## Checks

```bash
npm run typecheck
npm run lint
npm test
DATABASE_URL=postgresql://... npm run test:db   # needs an empty Postgres database
```

## Docs

- [Setup: accounts and keys](docs/setup.md)
- [Architecture](docs/architecture.md)
- [Progress log](docs/progress.md)

## Licence

All rights reserved. No licence is granted to use, copy or change this code.
