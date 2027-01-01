// What this page says must match src/domain/pay.ts, tax.ts, rosters.ts and health.ts.
import { WHO_SEES_WHAT } from './layout.mjs';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Two weeks of 4 on, 4 off on a hospital ward (H), with cafe shifts (C) on two of the days off. */
const FORTNIGHT = ['H', 'H', 'H', 'H', '', 'C', '', '', 'H', 'H', 'H', 'H', 'C', ''];
const JOBS = { H: ['ward', 'Ward'], C: ['cafe', 'Cafe'], '': ['off', 'Off'] };

const week = (from) =>
  `<tr>${FORTNIGHT.slice(from, from + 7)
    .map((job) => `<td><span class="${JOBS[job][0]}">${JOBS[job][1]}</span></td>`)
    .join('')}</tr>`;

const styles = `
.roster { table-layout: fixed; }
.roster th { font-weight: 600; font-size: 14px; padding: 0 0 6px; }
.roster td { padding: 3px; }
.roster span { display: grid; place-items: center; min-height: 64px; border-radius: 12px; font-size: 12px; font-weight: 600; overflow: hidden; }
.ward { background: var(--violet); color: var(--violet-text); }
.cafe { background: var(--amber); color: var(--amber-text); }
.off { color: var(--muted); border: 1px dashed var(--line); }
.sum { font-variant-numeric: tabular-nums; }
.sum th { font-weight: 400; text-align: left; padding: 10px 12px 10px 0; }
.sum td { text-align: right; padding: 10px 0; white-space: nowrap; }
.sum tr + tr > * { border-top: 1px solid rgba(100, 116, 139, 0.3); }
.sum .total > * { font: 700 22px/1.3 "Space Grotesk", system-ui, sans-serif; }
.night { margin: 28px 0 0; }
.bar { display: grid; grid-template-columns: repeat(24, 1fr); gap: 0; height: 88px; border-radius: 20px; overflow: hidden; background: var(--line); }
.bar div { display: flex; flex-direction: column; justify-content: center; padding: 0 8px 0 16px; font-weight: 600; line-height: 1.35; }
.bar small { font-size: 14px; font-weight: 400; }
.bar .work { grid-column: 2 / 14; background: var(--violet); color: var(--violet-text); }
.bar .sleep { grid-column: 15 / 23; background: var(--blue); color: var(--blue-text); }
.night figcaption { margin-top: 12px; }
@media (max-width: 359px) { .roster td { padding: 2px; } .roster span { font-size: 10px; } }
@media (min-width: 720px) { .roster span { min-height: 80px; font-size: 15px; } }`;

export default {
  path: '/shift-pay-australia',
  title: 'Shift Roster, Pay & Tax Estimator Australia | Kinroot',
  description:
    'Put every job on one roster. Estimate fortnightly pay with casual loading, penalty rates and tax, and plan your sleep around shifts. Made in Australia.',
  menu: 'Shift pay in Australia',
  updated: '2027-01-01',
  styles,
  screenshot: { name: 'work', alt: 'Kinroot’s Work page: hours and pay for the week, the shift you’re on now, and a work log with two jobs.' },
  heading: 'One shift roster for every job, with your pay worked out',
  lead: 'Kinroot puts every shift in one place and estimates what you’ll be paid, before and after tax.',
  body: () => `
<section class="split even">
  <div>
    <h2>A roster for more than one job</h2>
    <ul class="points">
      <li>Add each employer, client, rideshare or delivery job with its own rate and colour.</li>
      <li>Set regular shifts once, or a rotating roster such as 4 on, 4 off.</li>
      <li>Plan days off, and those shifts stop counting.</li>
      <li>See which days you and your family are off together.</li>
    </ul>
  </div>
  <div class="panel plain">
    <table class="roster">
      <caption>Example fortnight: 4 on, 4 off on a ward, plus a cafe job</caption>
      <thead><tr>${DAYS.map((day) => `<th scope="col">${day}</th>`).join('')}</tr></thead>
      <tbody>${week(0)}${week(7)}</tbody>
    </table>
  </div>
</section>

<section>
  <div class="intro">
    <h2>Casual loading and penalty rates</h2>
    <p>You enter the rates from your award, agreement or payslip. Kinroot doesn’t look up awards for you.</p>
  </div>
  <div class="pair">
    <div class="panel plain">
      <h3>Your hourly rate</h3>
      <table class="sum">
        <tr><th scope="row">Base rate</th><td>$30.00</td></tr>
        <tr><th scope="row">25% casual loading</th><td>+ $7.50</td></tr>
        <tr class="total"><th scope="row">Enter this rate</th><td>$37.50</td></tr>
      </table>
      <p>For a Saturday rate of $45, enter 1.2, because $45 ÷ $37.50 = 1.2.</p>
    </div>
    <div class="panel">
      <h3>What an 8 hour shift pays</h3>
      <table class="sum">
        <tr><th scope="row">Paid hours, after a 30 minute unpaid break</th><td>7.5 h</td></tr>
        <tr class="total"><th scope="row">Weekday</th><td>$281.25</td></tr>
        <tr class="total"><th scope="row">Saturday</th><td>$337.50</td></tr>
      </table>
      <p>Before tax.</p>
    </div>
  </div>
  <p class="after">You can add Saturday, Sunday, public holiday, afternoon, night and overtime rates. If several apply, Kinroot uses the highest. Check your own rates with the <a href="https://www.fairwork.gov.au/" rel="noopener">Fair Work Ombudsman</a>.</p>
</section>

<section class="split">
  <div>
    <h2>A fortnightly pay and tax estimator</h2>
    <p>Choose weekly, fortnightly or monthly pay for each job, and the day your pay period starts.</p>
  </div>
  <dl class="pairs">
    <div><dt>Pay period</dt><dd>Kinroot adds up the shifts you’ve worked and the ones still to come.</dd></div>
    <div><dt>Tax year</dt><dd>For Australia, it estimates income tax and the Medicare levy across all your jobs. You can add other pay and deductions.</dd></div>
    <div><dt>What it assumes</dt><dd>You’re an Australian resident for tax, and single for the Medicare levy.</dd></div>
    <div><dt>What it leaves out</dt><dd>HELP and other study loans.</dd></div>
  </dl>
</section>

<section>
  <div class="intro">
    <h2>A sleep schedule for shift workers</h2>
    <p>Tell Kinroot your usual bedtime and how long you like to sleep. When a shift is in the way, it finds the closest time with enough room, leaving an hour on each side of work.</p>
  </div>
  <figure class="night">
    <div class="bar">
      <div class="work">Night shift<small>7 pm to 7 am</small></div>
      <div class="sleep">Sleep<small>8 am to 4 pm</small></div>
    </div>
    <figcaption class="small">Example: 8 hours of sleep and a usual bedtime of 10:30 pm, moved to after the shift.</figcaption>
  </figure>
  <p class="after">It also finds 20 to 45 minute gaps for a workout. These are general ideas, not medical advice.</p>
</section>

<section>
  <div class="intro">
    <h2>Your pay is yours</h2>
    <p>If you share your work times, others in your household see when you’re working and nothing about what you earn.</p>
  </div>
${WHO_SEES_WHAT}
</section>
`,
  also: { path: '/maple-alternative', text: 'Coming from the Maple app? See how to move your family' },
  note: 'Pay and tax figures are estimates, not financial or tax advice. Your payslip is what counts.',
};
