// What this page says must match src/domain/pay.ts, tax.ts, rosters.ts and health.ts.
export default {
  path: '/shift-pay-australia',
  title: 'Shift Roster, Pay & Tax Estimator Australia | Kinroot',
  description:
    'Put every job on one roster. Estimate fortnightly pay with casual loading, penalty rates and tax, and plan your sleep around shifts. Made in Australia.',
  menu: 'Shift pay in Australia',
  updated: '2026-12-28',
  screenshot: { file: 'work.webp', alt: 'Kinroot’s Work page: hours, pay and shifts for the week across jobs.' },
  heading: 'One shift roster for every job, with your pay worked out',
  lead: 'Two jobs, changing shifts and a different rate on Sunday? Kinroot puts every shift in one place and estimates what you’ll be paid, before and after tax.',
  body: `
<section>
  <h2>A roster for more than one job</h2>
  <ul>
    <li>Add each employer, client, rideshare or delivery job with its own rate and colour.</li>
    <li>Set regular shifts once, or a rotating roster such as 4 on, 4 off.</li>
    <li>Plan days off, and those shifts stop counting.</li>
    <li>See which days you and your family are off together.</li>
  </ul>
</section>

<section>
  <h2>A fortnightly pay and tax estimator</h2>
  <p>Choose weekly, fortnightly or monthly pay for each job, and the day your pay period starts. Kinroot adds up the shifts you’ve worked and the ones still to come.</p>
  <p>For Australia, it also estimates income tax and the Medicare levy for the tax year across all your jobs. You can add other pay and deductions. It assumes you’re an Australian resident for tax and single for the Medicare levy, and leaves out HELP and other study loans.</p>
</section>

<section>
  <h2>Casual loading and penalty rates</h2>
  <p>You enter the rates from your award, agreement or payslip. Kinroot doesn’t look up awards for you.</p>
  <ul>
    <li><b>Casual loading:</b> enter your hourly rate with the loading already in it.</li>
    <li><b>Penalty rates:</b> add Saturday, Sunday, public holiday, afternoon, night and overtime rates as a number times your hourly rate. If several apply, Kinroot uses the highest.</li>
  </ul>
  <div class="example">
    <h3>Example</h3>
    <p>A $30 base rate with 25% casual loading is <b>$37.50 an hour</b>. If your Saturday rate is $45, enter 1.2, because $45 ÷ $37.50 = 1.2.</p>
    <p>An 8 hour shift with an unpaid 30 minute break is 7.5 paid hours. That’s <b>$281.25</b> on a weekday and <b>$337.50</b> on a Saturday, before tax.</p>
  </div>
  <p>Check your own rates with the <a href="https://www.fairwork.gov.au/" rel="noopener">Fair Work Ombudsman</a>.</p>
</section>

<section>
  <h2>A sleep schedule for shift workers</h2>
  <p>Tell Kinroot your usual bedtime and how long you like to sleep. When a shift is in the way, it finds the closest time with enough room, leaving an hour on each side of work. It also finds 20 to 45 minute gaps for a workout.</p>
  <p>These are general ideas, not medical advice.</p>
</section>

<section>
  <h2>Your pay is yours</h2>
  <p>Other adults in your household can’t see your jobs, pay rates, tax estimate or health details. If you share your work times, they see when you’re working and nothing about what you earn. Exercise minutes show only if you add them to a family challenge.</p>
</section>
`,
  also: { path: '/maple-alternative', text: 'Coming from the Maple app? See how to move your family' },
  note: 'Pay and tax figures are estimates, not financial or tax advice. Your payslip is what counts.',
};
