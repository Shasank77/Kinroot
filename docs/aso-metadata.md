# Store listing text

Text for Google Play and the App Store, ready to paste. Every field with a limit is written as `field (max N): text`, and `node scripts/check-search.mjs --text` counts them all and fails when one is too long.

**Before pasting anything**

- Check the text against the version you're submitting. It describes what Kinroot does on 28 December 2026.
- Leave out the lines under "Add only when it's live" until each one works in the store build.
- The launch offer ends on 31 January 2027. Take it out of both listings by then.
- `{{KINROOT_SUPPORT_EMAIL}}` is a placeholder. Replace it with Kinroot's own address, the same one as `EXPO_PUBLIC_SUPPORT_EMAIL`. Never use a personal Gmail.
- Both stores ban rankings such as "best" and "#1" in names. Google also bans "free" and other price words in the title, icon and developer name. Sources: [Google Play metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842?hl=en), [Apple product page guide](https://developer.apple.com/app-store/product-page/).
- The listings use "family organizer" because that's the phrase set for this launch. Australians usually spell it "organiser", so that spelling is in Apple's keywords.

## Google Play

Google has no keyword field. It reads the title and both descriptions.

- Title, main (max 30): `Kinroot: Family & Shift Roster`
- Title, A/B variant (max 30): `Kinroot: Shift Pay & Family`
- Short description, main (max 80): `Multi-job shifts, AU pay & tax, plus private family tasks & sleep.`
- Short description, A/B variant (max 80): `Track multi-job rosters, AU tax & shared kids tasks with strict privacy.`

Google tests titles only through custom store listings, not store listing experiments. Short descriptions can go in an experiment. Change one thing at a time.

### Full description (max 4000)

<!-- play-description:start -->
```text
See your shifts, your estimated pay and the kids' day in one plan.
Kinroot is for Australian parents and anyone juggling more than one job, and your pay and health stay private to you.

TODAY: START WITH THE MORNING BRIEF
• A short summary of your work, tasks and family plans, set for 6:00 am unless you change it
• Everyone's day in time order
• Tap a face to see one person's plans
• Tick off tasks and routines as you go

WORK: EVERY JOB ON ONE ROSTER
• Add several employers, clients, rideshare or delivery jobs
• Set regular shifts once, or a rotating roster such as 4 on, 4 off
• Choose weekly, fortnightly or monthly pay for each job
• Enter your casual rate with the loading included, then add penalty rates for weekends, public holidays, afternoons, nights and overtime
• See pay so far, pay still to come and a tax estimate for the year

FAMILY: SHARE THE LOAD
• Give a task to one or more people
• Set up routines and activities for kids and pets, and name the adult who's helping
• Share one shopping list
• Choose what each person can view or edit
• See the days you're all off together

HEALTH: FIT IT AROUND WORK
• A sleep window that moves when a shift is in the way
• Gaps of 20 to 45 minutes for a workout
• Simple daily habits and an energy check
• Turn it off and delete your health data at any time

ME: YOUR SETTINGS, YOUR CHOICE
• Pick your brief time, and light or dark mode
• Manage who's in your household
• Delete your account in the app

PRIVATE WHERE IT COUNTS
Other adults in your household can't see your jobs, pay rates, tax estimate or health details. You can share when you're working without sharing what you earn. The only health detail anyone else sees is exercise minutes you choose to add to a family challenge. Household data is stored in Sydney. No ads, and we don't sell your data.

LAUNCH OFFER
Every feature is free until 31 January 2027, Sydney time. After that, the planned free version keeps 1 job and up to 3 kids, teens or pets, with no more than 2 kids or teens.

GOOD TO KNOW
Pay and tax figures are estimates, not financial or tax advice. You enter your own rates, because Kinroot doesn't look up awards. The tax estimate covers Australia and the United States. Sleep and workout ideas are general, not medical advice.

Kinroot is a family organizer made by Gurk Studio in Grafton, NSW.
Questions? {{KINROOT_SUPPORT_EMAIL}}
```
<!-- play-description:end -->

## Apple App Store

- Name (max 30): `Kinroot: Family & Shift Roster`
- Subtitle (max 30): `Pay, tax, kids' tasks & sleep`
- Promotional text (max 170): `Every feature is free until 31 January 2027, Sydney time. Put your shifts, estimated pay and the kids' day in one plan. Your pay and health stay private to you.`
- Keywords (max 100): `organiser,planner,calendar,household,chores,pets,shopping,routine,income,hours,casual,penalty,rates`

Use the Google Play full description for Apple's description too. Apple doesn't search it, and the first sentence matters most.

Apple combines words from the name, subtitle and keywords, so none is repeated. It treats "app", category names and other apps' names as wasted or not allowed, so "Maple" stays out.

## First 3 screenshots

Use real screens with sample data. Captions, in order:

1. Multi-job shifts & AU pay/tax
2. Shared Family tasks for kids & pets
3. Private pay & health — hidden from other adults

What each one shows:

1. Work, with two jobs, the fortnight's hours and pay, and the tax estimate.
2. Family, with tasks given to people and a pet's routine.
3. Health, with the sleep window around a shift.

## Add only when it's live

| Line for the description | Wait until |
| --- | --- |
| See your phone's calendar beside your family's plans. Those events stay on your phone. | It works in the store build on a real phone |
| Get your Morning Brief and reminders on your phone. | Notifications work in the store build on a real phone |
| Hear about a new task straight away. | The Firebase and Apple push keys are connected |
| See your steps and sleep from Health Connect or Apple Health. | It works on a real phone, and Google has approved the health apps declaration |

## Privacy answers for both stores

Taken from the app's code on 28 December 2026. Check them again against the build you submit. The public version is on the [Kinroot privacy page](https://gurkstudio.com.au/kinroot/privacy/).

| Data | Google Play type | Apple type | Needed or optional |
| --- | --- | --- | --- |
| Name, email address | Personal info | Contact info | Needed |
| Account ID | Personal info: user IDs | Identifiers: user ID | Needed |
| Pay rates, shifts, amounts earned | Financial info: other financial info | Financial info: other financial info | Optional |
| Workouts, energy, habits, sleep settings, challenge minutes | Health and fitness | Health and fitness | Optional |
| Events, activities and birthdays people type in | Calendar: calendar events | User content: other | Optional |
| Tasks, routines, shopping, notes | App activity: other user-generated content | User content: other | Optional |
| Notification token, once push is on | Device or other IDs | Identifiers: device ID | Optional |

- **Why it's used:** app functionality and account management only.
- **Linked to the person:** yes. **Used for tracking:** no. **Ads or analytics:** none.
- **Shared with others:** no. Supabase, Resend and Expo handle data for Kinroot as service providers.
- **Encrypted while it's sent:** yes.
- **People can ask for deletion:** yes, in the app and at https://gurkstudio.com.au/kinroot/delete-account/.
- **Stays on the phone, so not collected:** phone calendar events, steps and sleep read from Health Connect or Apple Health, and tax details.
