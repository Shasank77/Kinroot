# Changelog

All notable changes to Kinroot. Dates are in Australia/Sydney time.

## Unreleased

### Merged
- App foundation, pull request #1 (23 Dec 2026).

### Security
- Third and fourth security tests: someone who left or was removed comes back to a household only by accepting an invite. Before, anyone who manages people could bring them back without asking, and see their work times again (25 Dec 2026).
- Second security test, on the web version: a password someone else set on your email address before you joined is cleared when you sign in with a code. Someone removed from a household loses its saved plans on their device as soon as the app checks, and the set-up page says what happened. The web app can't be shown inside another website, and publishing stops if the secret Supabase key was put in Expo by mistake (24 Dec 2026).
- Security review before release: unused invites stop working when the person who made them is removed or their permissions change, the server alone picks invite codes (stronger ones) and their 7 days, and 10 wrong codes a day is the limit. Someone who was removed can't edit their old details, and their work times leave the timeline. Nobody else can delete a signed-in person's jobs and pay. The jobs limit also applies when an archived job is brought back. Signed-out visitors have no rights on any table. Android no longer copies the app's saved data to Google's backup, and signing out works offline (24 Dec 2026).

### Fixed
- Today shows the family’s tasks and routines with the other plans, for a day and a week, whoever they are given to. The brief is personal: your work and tasks, what you do or help with, and what is for the whole household; other people’s plans are only in the list under it. The week brief keeps some of every kind, so a week of shifts no longer hides the rest. Whose plans starts with Everyone, shown as chosen until you pick a person, and picking a person keeps events for the whole household (25 Dec 2026).
- Someone removed from their household while a form or another page is open goes to the set-up page straight away, instead of a page that keeps loading (25 Dec 2026).
- On the narrowest phones, long job and family names stay inside their buttons, and the times for afternoon and night rates aren't cut off (25 Dec 2026).
- "Share invite" becomes "Copy invite" in browsers that can't open a share sheet, where the button did nothing (24 Dec 2026).
- On the narrowest phones, all colours fit, start and end times aren't cut off, and "No limit" no longer runs together on Plans. Routine step times show in full on every phone (24 Dec 2026).
- Publish web app moves the main web address to the new version again when Expo leaves it behind, and says so when the Supabase address has something extra on the end (24 Dec 2026).
- You can delete your account from the set-up page too, for someone who left or was removed from their household (24 Dec 2026).
- Leaving a household and deleting an account wait until you're online, instead of asking you to confirm later when the connection returns (24 Dec 2026).
- Editing a routine keeps today's ticks on the steps that stay (24 Dec 2026).
- Jobs, pay and work logs stay with their owner when a household is deleted, also for someone who was removed from it (24 Dec 2026).
- With Own items access, people see events for the whole household, the routine steps they help with, and the names of the people on their plans instead of "Someone" (24 Dec 2026).
- Changing an event's kind from Birthday to something else takes off all day and yearly again (24 Dec 2026).
- New events and workouts start at the next full hour when their usual time has gone by today (24 Dec 2026).
- Pages for adding something say so when you don't have access, instead of failing when you save (24 Dec 2026).
- Archiving a job keeps the name and pay of work already logged for it, instead of showing "Archived job" and $0 (24 Dec 2026).
- A double tap on a slow phone no longer saves twice, "Add someone" always suggests a free colour, and names stop at the longest length that can be saved (24 Dec 2026).
- Something deleted or unticked on one phone now disappears on the family's other phones straight away, and plans load again when the connection comes back (24 Dec 2026).
- Sign-in accepts emailed codes of 6 to 10 digits. It cut them at 6, so nobody could sign in when Supabase sent longer ones (24 Dec 2026).
- On an iPhone, opened from the Home Screen, the tab bar and the end of each page stay clear of the home bar (24 Dec 2026).
- If the phone restarts Kinroot while someone reads their email, the page for the sign-in code comes back, so they don't need a new code (24 Dec 2026).
- People who join a household get a colour no one else there has. Before, everyone who joined had the same one (24 Dec 2026).
- The web app no longer says your phone gets the brief, because only the phone app sends reminders (24 Dec 2026).
- Saving a form with something missing moves to the first missed field and puts the cursor in it. Before, the message could be off the screen, so the button seemed to do nothing (24 Dec 2026).
- Messages such as "Cafe added" show at the top of the page, so they no longer cover the main button (24 Dec 2026).
- Text boxes, tick boxes, options and switches have outlines that are easier to see, in light and dark mode (24 Dec 2026).
- On the web, screen readers can jump between the sections of a page, and hear "Go back" on the back arrow (24 Dec 2026).
- Messages from the server's own checks now show as written, such as "You have already used a promo code" or "Inviting people to your household is part of the Family plan", instead of "Check the details and try again" or "Check your connection" (24 Dec 2026).
- Moving the start of an event or activity moves its end too, so an evening event no longer ends the next morning. The form says when a plan ends the next day (24 Dec 2026).
- Leaving a form with unsaved changes asks first (24 Dec 2026).
- Screen readers hear error messages when they appear, and on the web the Space key chooses options and ticks boxes (24 Dec 2026).
- Dark mode is readable: chosen options, primary buttons and red buttons have enough contrast, and initials turn dark on light colours in both modes (24 Dec 2026).
- On the web, screen readers hear which option is chosen and which item is ticked (24 Dec 2026).
- The tab bar labels are no longer cut off at the bottom (24 Dec 2026).
- The set-up page suggests a neutral household name and points to Me > Manage users for invitation codes (24 Dec 2026).
- The app opens again after you've logged work: pay rates and public holidays were saved for offline use in a form it couldn't read back (24 Dec 2026).
- If Kinroot can't check your sign-in, it says so with a Try again button. It used to show the set-up page, where a second household could be made by mistake (24 Dec 2026).
- A routine's steps and a job's pay rates save in one go, so a dropped connection part way no longer loses the old ones (24 Dec 2026).
- Today, Work and Family move on to the new day, or the new week, when the app is left open overnight (24 Dec 2026).
- Removing someone takes their name off tasks, events, activities and routine steps, and deletes tasks given only to them. Their own routines and activities are hidden, and come back if they rejoin (24 Dec 2026).
- Routines and activities can be for adults too (24 Dec 2026).
- The work log refuses a break as long as the shift, and the same hours logged twice at one job (24 Dec 2026).
- Events and activities can run past midnight, for up to 16 hours (24 Dec 2026).
- The shopping list puts toilet rolls, cling wrap, ice cream, peanut butter and similar items in the right aisle, and reads "2 x milk" as two milks (24 Dec 2026).
- On the web, a link straight to an event or other item opens it, on hosts that serve `404.html` for unknown pages (24 Dec 2026).
- Income totals wrap instead of running off small screens (24 Dec 2026).
- When someone deletes their account or is removed, their name comes off family tasks and events. A task given only to them is removed with them, and names already left behind are cleared (24 Dec 2026).
- The web app tells search engines to leave its pages out of results, shows a short description when a link is shared, and no longer publishes a page listing its screens (24 Dec 2026).
- The web build starts again: pages were loading without the app’s scripts, so nothing could be tapped (23 Dec 2026).
- Someone removed from a household can rejoin with a new invite; Family plan groups can be read by their owner and members; the Free dependent limit also applies when a removed dependent is brought back (23 Dec 2026).
- Saving or deleting from a form while offline closes the form and says it will save when you're back online. It used to keep spinning and warn that your work would be lost. If the save fails later, a message says so (24 Dec 2026).
- On the web, pages open offline even if you haven't opened them before, instead of an error page that only a reload could clear (24 Dec 2026).
- Overnight plans and shifts say "Until 9:00 am" on their second day, not the start time from the day before (24 Dec 2026).
- 29 February birthdays and yearly events show on 28 February in other years (24 Dec 2026).
- All-day events stay on their date in every time zone, including ones already saved (24 Dec 2026).
- Overtime on a shift with an unpaid break is right to the cent (24 Dec 2026).
- "Income so far" counts a shift once it's over, not as soon as it starts (24 Dec 2026).
- Teens no longer get a Work tab, which only said that work tracking is for adults (24 Dec 2026).
- The new job form uses your own currency when opened from a link or after a refresh (24 Dec 2026).

### Changed
- The brief's "Income so far" also says how much more is planned from shifts still to come this pay period, so a shift you just added shows up. The two add up to the total on Work (25 Dec 2026).
- What you can see and do shows each area's level as a badge with its own icon, so Edit and View are easy to tell apart (25 Dec 2026).
- Small text is a little larger everywhere, and lighter in dark mode, so descriptions are easier to read (25 Dec 2026).
- Small polish: Today shows the date, "Highlight in Coming up" is only asked for birthdays and yearly events, the work form says when a shift ends the next day, amounts keep their cents, and wording and apostrophes match across the app. Deleting an account from the set-up page is a plain button (24 Dec 2026).
- The first page no longer shows a sample morning brief. The brief shows on Today, after signing in (24 Dec 2026).
- When two people edit the same plan, the second is told what changed and asked before replacing it. It used to replace it without a word (24 Dec 2026).
- Sign out covers only the device you're using. "Sign out on every device" is a separate button (24 Dec 2026).
- Your own reminder is part of an event, activity or task's form, so one Save covers the page (24 Dec 2026).
- An invitation message has the web address and the steps for an iPhone, and you see it before you share it (24 Dec 2026).
- In an iPhone's browser, the first page says to add Kinroot to the Home Screen before signing in (24 Dec 2026).
- The quick tour sits above the page instead of over it, so it covers nothing it describes. On the web, Escape closes it (24 Dec 2026).
- The job form keeps weekend, holiday, night and overtime rates behind "Add extra rates" (24 Dec 2026).
- Steps on the Get started list have an arrow instead of an empty tick box, because tapping one opens a page (24 Dec 2026).
- Setting up a household asks which country you live in, and asks for a state only in Australia. It starts with a guess from the phone's time zone, which also picks the state (24 Dec 2026).
- Saving, adding or deleting something shows a short message, such as "Task given to Priya" (24 Dec 2026).
- The shopping list stays ready for the next item after you add one, and offers to raise the number when the item is already there (24 Dec 2026).
- Dates and times are chosen from a picker, in your phone's or browser's own format, instead of typed as YYYY-MM-DD and 24-hour times. Needs a new phone build (24 Dec 2026).
- Today is shorter: the brief shows its first four lines with a Show all button, the dates and the Day and Week switch share one row, and the people filter stays on one row (24 Dec 2026).
- The welcome page shows a picture of Today and what Kinroot does, and Create an account is the main button (24 Dec 2026).
- The primary account holder can give someone no work times, which hides their Work tab, and Family hides for someone who can see none of the calendar, activities, routines or shopping list (their tasks show on Today). The Family plan card shows the price per person (24 Dec 2026).
- On Today, the Day and Week switch and the dates sit above the brief and control it: the brief covers the day or the whole week you pick, not only today (23 Dec 2026).

### Added
- Regular shifts, on the Work page: set the days and times once and Kinroot adds the shifts for about a year ahead, every week or every 2 to 4 weeks. You can change or delete one shift for that day only, and choose what happens on public holidays (25 Dec 2026).
- Days off and holidays, on the Work page: planned shifts on those days no longer count, the family sees who is off on Today, and paid leave counts in expected pay at the base rate (25 Dec 2026).
- Afternoon shift loading for hourly jobs, under Extra rates. Switch it on and it starts at 15% for the whole of a weekday shift that finishes after 6 pm and by midnight; you can change the rate and the times. It counts in expected pay and the tax estimate (25 Dec 2026).
- Rideshare, delivery and freelance jobs. Rideshare and delivery ask what you earned each time instead of a set rate, and count as self-employed income in the tax estimate (24 Dec 2026).
- Leave household, under Me, to join or start another one. Your jobs, pay and My Health come with you (24 Dec 2026).
- Help page, opened from Me and the welcome page: answers to common questions, a contact form that opens your email app with the message filled in, and a button to take the quick tour (24 Dec 2026).
- Quick tour after someone sets up or joins a household: a card on each tab says what it is for. People can skip it, and take it again from Help (24 Dec 2026).
- "Get started" list on Today: add your family, your job and next shift, your first event, and turn on the morning brief. Each step can be skipped, and the list goes away once nothing is left (24 Dec 2026).
- Health tab for adults, private to each person: free gaps for a 20 to 45 minute workout around shifts, sleep and family plans, added in one tap; this week's workouts with "2 of 3 done"; a High, Steady or Low energy tap, where Low suggests a 15 minute walk or stretch; water, stretch and sleep habits; and, on Plus, a sleep window that moves around shifts and can mute task alerts and hold the morning brief until you wake. You turn it on yourself and can delete everything in it (24 Dec 2026).
- Steps and sleep on the Health tab (Pro): today's steps, last sleep and active minutes from Apple Health or Android Health Connect. Kinroot only reads them, after you connect it, and they stay on the phone. Needs a new phone build (24 Dec 2026).
- Family challenges on the Health tab: everyone's active minutes add up to one shared goal, with no ranking, weight or calories. Starting one is part of Pro and needs Edit for activities; everyone in the household can join, and teens see the Health tab for it. Adults can choose to have their own minutes added by their phone (24 Dec 2026).
- Activity reminders, separate from the brief: choose yes or no and how many minutes before when you make an event, activity or timed task. That is where everyone on it starts, and each person can change their own. Me has one switch for all of them and your usual time. Unless someone chooses, one-off plans remind you and repeating ones don't (24 Dec 2026).
- Manage users under Me: the primary account holder sets, for each person, No access, Own only, View or Edit for the calendar, activities, routines, tasks, shopping list, work times and people. The database enforces it. Family access is now view only for activities and routines, apart from ticking steps you help with (23 Dec 2026).
- Family tasks: assign a task to one or more people under Family, with an optional date, time and notes. Each person with a sign-in gets a notification, and the task shows in their day and week brief until someone ticks it off. Push to the phone needs the Expo setup in docs/setup.md (23 Dec 2026).
- The people involved show as avatars in their colours beside tasks, routine steps and activities on the Family tab (23 Dec 2026).
- Work tab shows estimated taxable income, tax and income after tax for the full tax year in Australia and the United States (federal tax only); other countries show gross income. Me has location and currency choices, saved on the device (23 Dec 2026).
- Work tab countdown to your next shift or activity, such as "Your next shift is in 13 hours", with what's on now (23 Dec 2026).
- The app opens on a welcome page until you sign in, with separate pages to sign in, create an account, or join with an invitation code. The name and code you type are filled in for you after you sign in. A build without Supabase settings opens there too, with a button to look around the sample data (23 Dec 2026).
- Plans page, opened from Your plan on the Me tab: a card for each plan with a Subscribe or Change plan button, monthly and yearly prices, a side-by-side comparison, and the promo code box. Paying isn't connected yet, so the buttons say so and charge nothing (24 Dec 2026).
- Me tab links to the privacy policy and the delete account page on gurkstudio.com.au, with the contact email; the Delete account card links to how deleting works and says the primary role passes to another adult (23 Dec 2026).
- Kinroot's logo, the K mark (a teal lowercase k with an amber dot on pale mint), as the app icon, Android adaptive and themed icons, splash screen, web favicon and the wordmark on the sign-in screen. Sources are in assets/brand (23 Dec 2026).
- The household's primary account holder sets what each member can see and do (Full, Family or Own items), and can hand the role to another adult. Invites can be by code or made out to an email address, so the person joins with one tap when they sign in. Sending invites is part of the Family plan; Free, Plus and Pro are for one person (open to everyone during the launch offer) (23 Dec 2026).
- Delete account under Me: deletes your profile and your own data at once; the household and shared items stay for other adults, and the last adult's deletion removes the whole household, with a warning first (23 Dec 2026).
- Launch offer: everything free until 31 Jan 2027; promo codes giving 3 months of Pro, redeemed under Me > Your plan; yearly prices for Plus, Pro and Family (23 Dec 2026).
- Public holiday dates for every state and territory for 2026 and 2027, from the Fair Work Ombudsman, so holiday pay rates work in the income estimate (23 Dec 2026).
- Phone calendars: show events from the calendars on your phone (Apple, and Google or Outlook accounts on the phone) on Today and in your brief; they stay on the phone (23 Dec 2026).
- Offline mode: the last loaded data shows without a connection, changes wait and send when the phone is back online, and a note says when you're offline (23 Dec 2026).
- Morning brief on Today: your work, the household's plans and, on Plus, who you're helping, birthdays this week, income so far and the shopping list (23 Dec 2026).
- Brief reminders on the phone at your chosen time, plus an optional evening look at tomorrow, set in Me (23 Dec 2026).
- Birthdays and yearly events: a Coming up list on the Family tab with ages and a countdown, highlighted a week ahead (23 Dec 2026).
- Shared shopping list: quick add with quantities, grouped by aisle, tick off, who added what, and clear ticked items (23 Dec 2026).
- Live sync: changes from anyone in the household appear on other phones through Supabase Realtime (23 Dec 2026).
- Kids' schedules: regular activities for kids, teens, pets and others, each with the person who helps, shown on the timeline for both of them (23 Dec 2026).
- Routines for any dependent: daily checklists on chosen days, with a time and helper for each step, ticked off on the Family tab (23 Dec 2026).
- Kinroot can go on an iPhone Home Screen from Safari, with its own icon, and open full screen like an app. A "Publish web app" button in GitHub Actions puts the web app online (24 Dec 2026).
- Database check that activities, routines, steps, ticks and events only name people in the same household (23 Dec 2026).
- Income estimate (Plus): expected pay per entry, today, this week and each job's pay period, using the hourly rate and optional Saturday, Sunday, night, public holiday and overtime rates (23 Dec 2026).
- Jobs and clients: employers or clients paid hourly, by day rate or a fixed price per job, with a pay period and colour; archive keeps logged work (23 Dec 2026).
- Work log on the Work tab: several entries a day across jobs, breaks, overnight shifts, planned or worked, and copy last week (23 Dec 2026).
- Hours summary: today, this week and each job's current pay period (23 Dec 2026).
- Kinroot calendar: add, edit and delete events, with repeats (daily, weekly on a day, monthly, yearly), who each event is for, and a reminder setting (23 Dec 2026).
- Household timeline on Today: day and week views, a filter for one person, work times from each adult (times only), and birthdays with ages (23 Dec 2026).
- Sign-in with a 6-digit email code, and onboarding to start a household or join one with an invite code (23 Dec 2026).
- Household members: add kids, teens, pets and others you look after, edit their details and colours, remove them, and invite adults or teens with a code (23 Dec 2026).
- Database guards so members cannot change households, link logins by editing, or make themselves adults (23 Dec 2026).
- Expo app for iPhone, Android and the web with five tabs: Today, Work, Family, Health and Me (23 Dec 2026).
- Kinroot theme from the screen designs: teal, Space Grotesk and Inter, light and dark (23 Dec 2026).
- Supabase foundation schema with row-level security for households, members, work, routines, events, shopping, calendar connections, briefs and plans (23 Dec 2026).
- Plan limits enforced in the app and the database: Free 1 job and 3 dependents, Plus 5 and 6, Pro and Family unlimited (23 Dec 2026).
- Lint, type checks, Jest tests, database tests and GitHub Actions CI (23 Dec 2026).
