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
2. Set up the database tables. Either way works:
   - **GitHub integration (no command line):** in the Supabase dashboard, open Project Settings > Integrations > GitHub, connect `Shasank77/Kinroot`, set the working directory to `.`, the production branch to `main`, and turn on deploy to production. Supabase then applies any new files in `supabase/migrations` each time something is merged into main. Connecting alone doesn't run them; the next merge does. Check Database > Migrations afterwards.
   - **Supabase CLI:** install it, then link and push the schema:
      ```bash
      npx supabase login
      npx supabase link --project-ref <your-project-ref>
      npx supabase db push
      ```
3. Copy `.env.example` to `.env` and fill in the project URL and anon key from Project Settings > API.
4. In Authentication > Providers, turn on Email.
5. Kinroot signs people in with a code instead of a link. In Authentication > Email Templates, change **both** Magic Link (sent when someone signs in) and Confirm signup (sent when someone creates an account). Replace the link with `{{ .Token }}` so the email shows the code, for example: `Your Kinroot code is {{ .Token }}`.
6. Add your own email sender under Authentication > Emails > SMTP Settings (Resend, Postmark, SendGrid or Amazon SES, for example). Supabase's built-in sender only allows 2 emails an hour, and free projects made since 3 June 2026 [can't change the email templates](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier) without their own sender, so step 5 needs this first.

### Security settings before release

These are set in the dashboard, not in this repository.

- **Email provider:** keep Confirm email on. Email invites trust the address someone signs in with. Set the email OTP expiry to 600 seconds (10 minutes), with 6 digits. Kinroot accepts codes of 6 to 10 digits, because new projects can start at 8.
- **Sign-in methods:** leave phone and anonymous sign-ins off, since the app doesn't use them.
- **URL configuration:** set the Site URL to the real web address, and list only addresses you own as redirect URLs. Remove localhost and wildcards.
- **Data API:** expose only the `public` schema. Never add `private`.
- **Rate limits:** keep the defaults or lower ones for sending and checking codes.
- **Your own accounts:** turn on two-step sign-in for Supabase, GitHub, Expo and the email sender. Never put the service_role key in the app, Expo or this repository.
- **Backups:** the free plan has no downloadable backups. Export the database (`supabase db dump`) now and then once real people use it.
- **Security Advisor:** open Advisors > Security after each release and read any warnings.

Google and Apple sign-in come later.

The free Supabase plan is fine for building and testing; it pauses a project after a week without use.

## Launch offer and promo codes

Everyone gets every feature free until the end of 31 January 2027 (Sydney time). The date lives in the `app_settings` table, which is what decides. To move it, run this in the Supabase SQL editor, and change `FREE_ACCESS_UNTIL` in `src/domain/plans.ts` to match so the app shows the same date:

```sql
update public.app_settings set free_access_until = '2027-01-31 23:59:59+11' where id = true;
```

The early testers' promo codes give Pro from when the launch offer ends (or when the code is used, if later) until the end of 30 April 2027, Sydney time, the same day for everyone, and can't be used after that day. A batch can instead give a number of months from when each code is used. Each code works once, and each person can use one code. The database keeps only a fingerprint (SHA-256 hash) of each code, so the list itself never goes into the repository or the database.

To load codes:
1. Save the codes as a CSV with the code in the first column, for example `promo-codes.csv` (the work tracker's Promo codes tab can be downloaded as CSV). Keep it out of git; `.gitignore` already skips `promo-codes*.csv`.
2. Run `node scripts/promo-codes.mjs promo-codes.csv --ends-on 2027-04-30 --batch "early testers" > load-promo-codes.sql`.
3. Open the Supabase SQL editor, paste `load-promo-codes.sql` and run it. Running it again skips codes already loaded.

People use a code in the app under Me > Your plan > Compare plans.

When the apps are in the stores, Apple and Google have their own offer codes (App Store Connect > Offer Codes, and Google Play Console > Promo codes) that RevenueCat reads. Codes for the stores are made in those consoles, not with this script; Kinroot's own codes keep working for anyone who already used one.

## Expo (test builds)

The repository is set up for the Expo account `kinroot` and the project `kinroot` (see `owner` in `app.json` and the profiles in `eas.json`). The `preview` profile makes an Android APK you can install straight on a phone.

1. **Project ID:** the first build fills this in by itself. It isn't a secret, and it shows on the project's overview page on expo.dev if you want to add it to `app.json` under `expo.extra.eas.projectId`.
2. **App settings for builds:** the `.env` file stays on your computer, so builds need the same two values set in Expo. In the project, open Environment variables, and add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (from Supabase > Project Settings > API) for the preview and production environments, with the visibility Plain text or Sensitive (not Secret, which builds can't put in the app). The anon key is made to ship inside the app; never add the service_role key.
   - **Support email:** when Kinroot has its own address, add `EXPO_PUBLIC_SUPPORT_EMAIL` the same way. Until then the app and the public pages show hello@gurkstudio.com.au.
   - **Web address:** if the web app moves, add `EXPO_PUBLIC_SITE_URL`, for example `https://kinroot.gurkstudio.com.au`. The search tags and sitemap follow it.
3. **Expo token for GitHub (one time):** in Expo, open the kinroot account's Access tokens, press Add robot, name it GitHub and give it the Developer role (Admin if a build says it lacks permission). Create a token for it and copy it. In GitHub, open this repository's Settings > Secrets and variables > Actions > New repository secret, name it `EXPO_TOKEN` and paste the token. The token never goes in the code or a chat.
4. **Android test build, no terminal:** in GitHub, open Actions > Android test build > Run workflow > Run workflow. The first run links the app to the Expo project and has Expo make the Android signing key. When the run finishes, its summary has a link to the build page on expo.dev. After about 10 to 20 minutes the build says Finished, and the page shows a QR code: scan it with your Android phone to install the app.
5. **From a terminal instead (optional):** `npx eas-cli@latest login`, then `npx eas-cli@latest build --platform android --profile preview`.

### Web app, also for iPhones without the App Store

1. Do steps 2 and 3 above first. The web app uses the preview environment, the same one as the Android test build.
2. In GitHub, open Actions > Publish web app > Run workflow > Run workflow. It takes a few minutes. The summary shows the web address, which stays the same each time you publish. Leave the address box empty unless a run says the address is taken.
3. If it says a production domain can't be set up, give the robot the Admin role in Expo and run it again.
4. On an iPhone, open the address in **Safari**, tap Share, then Add to Home Screen, and open Kinroot from its new icon **before** signing in. The Home Screen app keeps its own sign-in, separate from Safari's.

The web app has no notifications, phone calendars, or steps and sleep from Apple Health. Those need the iPhone build. Moving the web app to another address later means everyone adds it and signs in again.

### iPhone build

Needs the Apple Developer Program (99 USD a year). The first build has to run in a terminal, because Expo signs in to Apple to make the signing certificate:

1. `npx eas-cli@latest login`
2. `npx eas-cli@latest device:create`, and open its link on each iPhone to register it.
3. `npx eas-cli@latest build --platform ios --profile preview`, then open the build page on each registered iPhone to install.

A phone added later needs a new build. On a new membership, Apple can take 24 to 72 hours to accept a phone.

### Push notifications

Being given a task sends a push to the person's phones. Until this is set up, new tasks still show on Today and in the brief.

1. **Database:** nothing to do. The tasks migration turns on Supabase's `pg_net` extension, which sends the pushes.
2. **Project ID:** add the project ID to `app.json` under `expo.extra.eas.projectId` (it's on the project's overview page on expo.dev).
3. **Android:** create a project in the Firebase console, add an Android app with the package `com.kinroot.app`, and download `google-services.json`. Point `expo.android.googleServicesFile` in `app.json` at it. Then in Expo, open the project's Credentials > Android and upload a Firebase service account key for FCM V1. Never commit the service account key.
4. **iPhone:** needs the Apple Developer Program. The first iPhone build offers to create the push key.
5. Make a new build, allow notifications in the app, and assign a task from another person's phone.

Leave "Enhanced security for push notifications" off in Expo: the database sends without an access token.

### Steps and sleep from the phone

Reading Apple Health and Health Connect is built into the app itself, so it needs a new build. It doesn't work in a browser or in Expo Go.

1. **Android:** run the Android test build again and install it. Android 14 and later have Health Connect built in; on older phones install it from Google Play. Connect an app that records steps or sleep to it, then open Health in Kinroot and press Connect Health Connect.
2. **iPhone:** needs the Apple Developer Program. The build turns on HealthKit for the app.
3. **Before the Google Play release:** fill in the health apps declaration in Play Console for steps, sleep and exercise. Google has to approve it.
4. **Before either store release:** the privacy policy must say what health information Kinroot reads and saves.

## Later

Google Cloud, Apple, Google Play, RevenueCat and Stripe setup steps will be added here when those features are built.
