# Setup: accounts and keys

Nothing here is needed to run the app on sample data. Each account below is needed before the feature next to it can be used for real. No keys are stored in this repository: public settings go in `.env` (not committed) and secret keys go in Supabase or Expo secrets.

| Account | Needed for | Status |
| --- | --- | --- |
| Supabase project | Sign-in, database, live sync, morning brief jobs | To do |
| Expo account | Cloud builds (EAS Build) and server push notifications (the brief itself uses local notifications and needs no account) | To do |
| Google Cloud project | Google sign-in and Google Calendar | To do |
| Apple Developer Program | iPhone builds, Apple sign-in, App Store | To do |
| Google Play Console | Android release | To do |
| RevenueCat | Plans, free trials and the Family plan | To do |
| Stripe | Paying for plans on the web (later) | To do |

Apple and Google charge for developer accounts; check their current fees before signing up.

## Supabase

1. Create a project at supabase.com. Pick the Sydney region so Australian data stays in Australia.
2. Install the Supabase CLI, then link and push the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
3. Copy `.env.example` to `.env` and fill in the project URL and anon key from Project Settings > API.
4. In Authentication > Providers, turn on Email.
5. Kinroot signs people in with a 6-digit code instead of a link. In Authentication > Email Templates > Magic Link, put `{{ .Token }}` in the message so the email shows the code, for example: `Your Kinroot code is {{ .Token }}`.
6. Supabase's built-in email sender only allows a few emails an hour. Before inviting real users, add your own email sender under Authentication > SMTP Settings.

Google and Apple sign-in come later.

The free Supabase plan is fine for building and testing; it pauses a project after a week without use.

## Expo

1. Create an account at expo.dev.
2. Run `npx eas-cli@latest login` and `npx eas-cli@latest init` in this folder; it adds the project id to `app.json`.

## Later

Google Cloud, Apple, Google Play, RevenueCat and Stripe setup steps will be added here when those features are built.
