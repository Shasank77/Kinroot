// Facts about Maple come from its own farewell page, checked 30 Dec 2026:
// https://www.growmaple.com/farewell. Only say what Kinroot does today.
// The wording is right both on Maple's last day and after it.
import { WHO_SEES_WHAT } from './layout.mjs';

const YES = ['Shared calendar', 'Family tasks, with who does what', 'Repeating chores, as routines', 'Shopping list', 'Routines for kids and pets'];
const NO = ['Meal planner', 'Recipe box', 'Family email inbox', 'Shared photos', 'Importing a Maple or calendar file'];

export default {
  path: '/maple-alternative',
  title: 'Maple App Shutdown: A Maple Alternative for Australia',
  description:
    'Maple’s last day was set for 31 December 2026. Get your calendar, lists and chores back in order in 3 steps, then try Kinroot, made in Australia.',
  menu: 'Moving from Maple',
  updated: '2027-01-01',
  screenshot: { name: 'family', alt: 'Kinroot’s Family page: tasks and who they’re for, things to buy, routines and the next birthday.' },
  heading: 'Move your family from the Maple app in 3 steps',
  lead: 'Maple set 31 December 2026 as its last day. After that, <a href="https://www.growmaple.com/farewell" rel="noopener">Maple says</a> accounts close and everything in them is deleted for good. If it still opens for you, save your things now.',
  body: (screen) => `
<section class="split">
  <div>
    <h2>Get your plans back in 3 steps</h2>
    <p>Do the calendar first. If Maple no longer opens, you can still put most of it back together.</p>
  </div>
  <ol class="steps">
    <li>
      <h3>Save your calendar</h3>
      <p>Was Maple connected to Google Calendar? Open Google Calendar on a computer and see which plans are still there. Go to <b>Settings</b>, then <b>Import &amp; export</b>, and choose <b>Export</b>. You get a zip with a file for each calendar.</p>
      <p>Do that before you disconnect Maple, because disconnecting can remove its events from Google. Not connected? Write down the dates that matter, such as birthdays, appointments and school terms. School emails and appointment messages can help you find them.</p>
    </li>
    <li>
      <h3>Collect your lists and recipes</h3>
      <p>If Maple still opens, paste your shopping lists, to-do lists, notes and the recipes you really cook into a document, or take screenshots. If it doesn’t, start with this week’s shopping and add the rest as you remember it.</p>
    </li>
    <li>
      <h3>Write down your repeating chores</h3>
      <p>For each one, note who does it, which days and what time. Ask everyone at home, because each person remembers their own.</p>
    </li>
  </ol>

</section>

<section class="split even">
  <div class="stage violet">${screen({ name: 'today', alt: 'Kinroot’s Today page: a greeting that sums up the day, then the day’s plans in time order.' })}</div>
  <div>
    <h2>What Kinroot gives you instead</h2>
    <p>Kinroot is a private family organizer from a small studio in Grafton, NSW. It’s for households where the work roster and the kids’ week have to fit together.</p>
  <dl class="pairs">
    <div><dt>Shared family tasks</dt><dd>Give a task to one or more people. It shows on their Today page, where they tick it off. Repeating chores go in as routines, on the days you choose.</dd></div>
    <div><dt>A Morning Brief</dt><dd>One short summary of your own day: work, tasks, who needs picking up and what’s for the whole family.</dd></div>
    <div><dt>One calm page for the day</dt><dd>Today shows everyone’s plans in time order. Tap a face to see one person’s day.</dd></div>
    <div><dt>Reminders</dt><dd>You can set them on plans and tasks now. They arrive on your phone once the Android and iPhone apps are out, not in the web preview.</dd></div>
    <div><dt>Shopping, kids and pets</dt><dd>One shared shopping list, plus routines and activities for anyone you look after.</dd></div>
    <div><dt>No ads</dt><dd>We don’t show ads, sell your data or track you across other apps.</dd></div>
  </dl>

  </div>
</section>

<section>
  <div class="intro">
    <h2>What Kinroot doesn’t do</h2>
    <p>If meal planning is what you used most, another app may suit you better. You add your plans to Kinroot yourself.</p>
  </div>
  <div class="pair">
    <div class="panel plain">
      <h3>In Kinroot</h3>
      <ul>${YES.map((item) => `<li>${item}</li>`).join('')}</ul>
    </div>
    <div class="panel amber">
      <h3>Not in Kinroot</h3>
      <ul>${NO.map((item) => `<li>${item}</li>`).join('')}</ul>
    </div>
  </div>
</section>

<section>
  <div class="intro">
    <h2>Shared doesn’t mean everything</h2>
    <p>The person who sets up the household chooses what each person can view or edit.</p>
  </div>
${WHO_SEES_WHAT}
</section>
`,
  also: { path: '/shift-pay-australia', text: 'Work shifts? See how Kinroot estimates your pay' },
  note: 'Kinroot isn’t connected with Maple or its owner.',
};
