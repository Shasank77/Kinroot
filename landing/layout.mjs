// The frame around each public page: plain HTML with no scripts, so it opens fast on a phone.
import { ABOUT_URL, DELETE_URL, HOME, PRIVACY_URL, SHARE_IMAGE, SITE_URL, STUDIO_URL, SUPPORT_EMAIL } from './config.mjs';

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
/** Safe inside a script tag, whatever the text holds. */
const json = (data) => JSON.stringify(data).replaceAll('<', '\\u003c');

const STUDIO = { '@type': 'Organization', '@id': `${STUDIO_URL}/#business`, name: 'Gurk Studio', url: `${STUDIO_URL}/` };

/** No ratings or reviews: there are none to show. Android and iOS join operatingSystem when the store apps are out. */
export const APP_DATA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${SITE_URL}/#app`,
  name: 'Kinroot',
  url: `${SITE_URL}/`,
  description: HOME.description,
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'Web',
  inLanguage: 'en-AU',
  image: SHARE_IMAGE,
  featureList: [
    'Shift roster for several jobs',
    'Pay and tax estimates for Australia',
    'Shared family tasks, routines and shopping list',
    'Morning Brief',
    'Sleep window around shifts',
  ],
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'AUD',
    description: 'All features are free until 31 January 2027, Sydney time.',
  },
  publisher: STUDIO,
};

function pageData(page) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE_URL}${page.path}`,
    url: `${SITE_URL}${page.path}`,
    name: page.title,
    description: page.description,
    inLanguage: 'en-AU',
    dateModified: page.updated,
    about: { '@type': 'SoftwareApplication', '@id': `${SITE_URL}/#app`, name: 'Kinroot', url: `${SITE_URL}/` },
    publisher: STUDIO,
  };
}

/** The tags that let a page be found and shared. The app's private pages never get these. */
export function searchTags({ path, title, description }, data) {
  const url = `${SITE_URL}${path}`;
  return `<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Kinroot" />
<meta property="og:locale" content="en_AU" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${escape(title)}" />
<meta property="og:description" content="${escape(description)}" />
<meta property="og:image" content="${SHARE_IMAGE}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Kinroot: your shifts, your pay and the kids’ day, in one plan" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escape(title)}" />
<meta name="twitter:description" content="${escape(description)}" />
<meta name="twitter:image" content="${SHARE_IMAGE}" />
<script type="application/ld+json">${json(data)}</script>`;
}

export const homeTags = () => searchTags({ path: '/', ...HOME }, APP_DATA);

const STYLES = `
@font-face { font-family: "Space Grotesk"; src: url("/landing/heading.woff2") format("woff2"); font-weight: 700; font-display: swap; }
@font-face { font-family: Inter; src: url("/landing/text.woff2") format("woff2"); font-weight: 400; font-display: swap; }
@font-face { font-family: Inter; src: url("/landing/text-strong.woff2") format("woff2"); font-weight: 600; font-display: swap; }
:root { color-scheme: light dark; --page: #F8FAFC; --card: #FFFFFF; --text: #0F172A; --muted: #475569; --line: #E2E8F0; --main: #0F766E; --fill: #0F766E; --mint: #CFF5EA; --mint-text: #134E4A; --blue: #DBEAFE; --blue-text: #1E3A8A; --violet: #EDE7FE; --violet-text: #3B1D82; --amber: #FEF0CF; --amber-text: #713F12; }
@media (prefers-color-scheme: dark) { :root { --page: #0B1220; --card: #0F172A; --text: #F1F5F9; --muted: #B4C0D0; --line: #334155; --main: #5EEAD4; --mint: #123B38; --mint-text: #D9FBF1; --blue: #172E55; --blue-text: #DBEAFE; --violet: #2C2354; --violet-text: #EDE9FE; --amber: #3B2F12; --amber-text: #FEF3C7; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--page); color: var(--text); font: 400 17px/1.6 Inter, system-ui, sans-serif; -webkit-text-size-adjust: 100%; }
.wrap { max-width: 1160px; margin: 0 auto; padding: 0 20px; }
header .wrap { display: flex; align-items: center; gap: 8px 28px; min-height: 76px; }
.logo { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; margin-right: auto; color: var(--main); font: 700 24px/1 "Space Grotesk", system-ui, sans-serif; text-decoration: none; }
header nav { display: none; }
header nav a { display: inline-flex; align-items: center; min-height: 44px; color: var(--text); text-decoration: none; }
header nav a[aria-current] { color: var(--main); font-weight: 600; }
a { color: var(--main); text-underline-offset: 3px; }
a:focus-visible { outline: 3px solid var(--main); outline-offset: 3px; border-radius: 6px; }
h1, h2, h3 { font-family: "Space Grotesk", system-ui, sans-serif; font-weight: 700; line-height: 1.15; text-wrap: balance; }
h1 { font-size: clamp(36px, 5.2vw, 60px); line-height: 1.06; letter-spacing: -0.02em; margin: 0 0 20px; }
h2 { font-size: clamp(27px, 3.4vw, 38px); letter-spacing: -0.01em; margin: 0 0 14px; }
h3 { font-size: 20px; margin: 0 0 6px; }
p { margin: 0 0 14px; text-wrap: pretty; }
b { font-weight: 600; }
.lead { font-size: 19px; color: var(--muted); max-width: 34em; }
.button { display: inline-flex; align-items: center; justify-content: center; min-height: 52px; padding: 12px 24px; border-radius: 14px; background: var(--fill); color: #FFFFFF; font-weight: 600; text-decoration: none; }
.button.quiet { min-height: 44px; padding: 8px 18px; background: var(--mint); color: var(--mint-text); }
.button:hover { background-image: linear-gradient(rgba(15, 23, 42, 0.1), rgba(15, 23, 42, 0.1)); }
.button:active { opacity: 0.85; }
.small { font-size: 15px; color: var(--muted); }
.hero { display: grid; gap: 28px; padding: 28px 0 0; }
section { margin-top: 80px; }
.intro { max-width: 640px; }
.stage { display: flex; justify-content: center; height: 440px; padding: 32px 20px 0; border-radius: 28px; overflow: hidden; background: var(--mint); }
.stage.violet { background: var(--violet); }
.stage img { display: block; width: 100%; max-width: 320px; height: auto; align-self: flex-start; border-radius: 28px; box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.12), 0 24px 48px -20px rgba(15, 23, 42, 0.35); }
.split { display: grid; gap: 28px; }
.points { list-style: none; margin: 0; padding: 0; }
.points li { padding: 14px 0; border-top: 1px solid var(--line); }
.points li:first-child { border-top: 0; padding-top: 0; }
.steps { list-style: none; counter-reset: step; margin: 0; padding: 0; }
.steps li { counter-increment: step; position: relative; padding: 0 0 28px 60px; }
.steps li:last-child { padding-bottom: 0; }
.steps li::before { content: counter(step); position: absolute; left: 0; top: 0; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--mint); color: var(--mint-text); font: 700 18px/1 "Space Grotesk", system-ui, sans-serif; }
.steps h3 { padding-top: 8px; }
.steps p:last-child { margin-bottom: 0; }
.pairs { margin: 0; }
.pairs div { padding: 14px 0; border-top: 1px solid var(--line); }
.pairs div:first-child { border-top: 0; }
.pairs dt { font-weight: 600; }
.pairs dd { margin: 2px 0 0; color: var(--muted); }
.pair { display: grid; gap: 16px; margin-top: 24px; }
.panel { border-radius: 24px; padding: 24px; background: var(--mint); color: var(--mint-text); }
.panel.violet { background: var(--violet); color: var(--violet-text); }
.panel.amber { background: var(--amber); color: var(--amber-text); }
.panel.blue { background: var(--blue); color: var(--blue-text); }
.panel.plain { background: var(--card); color: var(--text); border: 1px solid var(--line); }
.panel ul { margin: 0; padding-left: 20px; }
.panel li { margin-top: 8px; }
.panel p:last-child { margin-bottom: 0; }
.after { margin: 20px 0 0; max-width: 46em; }
table { width: 100%; border-collapse: collapse; }
caption { text-align: left; font-weight: 600; padding-bottom: 8px; }
.end { background: #134E4A; color: #FFFFFF; border-radius: 28px; padding: 32px 24px; }
.end img { display: none; }
.end p { max-width: 36em; }
.end .button { background: #FFFFFF; color: #134E4A; }
.end .small { color: #CFF5EA; margin: 0; }
.end a:focus-visible { outline-color: #FFFFFF; }
.closing { padding: 24px 0 48px; }
.next { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; }
footer { border-top: 1px solid var(--line); padding: 24px 0 40px; }
footer nav { display: flex; flex-wrap: wrap; gap: 0 20px; }
footer nav a { display: inline-flex; align-items: center; min-height: 44px; }
@media (min-width: 720px) {
  .pair { grid-template-columns: 1fr 1fr; }
  .pairs div { display: grid; grid-template-columns: 180px 1fr; gap: 20px; }
  .pairs dd { margin: 0; }
}
@media (min-width: 960px) {
  header nav { display: flex; gap: 24px; }
  .hero { grid-template-columns: 1.1fr 1fr; align-items: center; gap: 56px; }
  .hero .stage { height: 580px; padding-top: 48px; }
  .hero .stage img { max-width: 340px; }
  section { margin-top: 104px; }
  .split { grid-template-columns: 1fr 1.6fr; gap: 56px; }
  .split.even { grid-template-columns: 1fr 1.1fr; align-items: center; }
  .split .stage { height: 600px; padding-top: 48px; }
  .panel { padding: 32px; }
  .end { display: grid; grid-template-columns: 1.4fr 1fr; align-items: center; gap: 48px; padding: 56px; }
  .end img { display: block; width: 100%; height: auto; }
}`;

/** Two lists side by side: what the household shares, and what stays with one person. */
export const WHO_SEES_WHAT = `
  <div class="pair">
    <div class="panel">
      <h3>Your household can see</h3>
      <ul>
        <li>The shared calendar and family tasks</li>
        <li>Your work times, if they’re shared, without what you earn</li>
        <li>Exercise minutes you add to a family challenge</li>
      </ul>
    </div>
    <div class="panel violet">
      <h3>Only you see</h3>
      <ul>
        <li>Your jobs and pay rates</li>
        <li>What you earn and your tax estimate</li>
        <li>Your health details</li>
      </ul>
    </div>
  </div>`;

/** A phone screen from the app, light or dark like the reader's own setting. */
export function screen({ name, alt }, { width, height }, lazy = true) {
  return `<picture><source srcset="/landing/${name}-dark.webp" media="(prefers-color-scheme: dark)" /><img src="/landing/${name}.webp" alt="${escape(alt)}" width="${width}" height="${height}"${lazy ? ' loading="lazy"' : ''} /></picture>`;
}

const OFFER = `
<section class="end" aria-labelledby="offer">
  <div>
  <h2 id="offer">Try Kinroot in your browser</h2>
  <p>Every feature is free until 31 January 2027, Sydney time. After that, the planned free version keeps 1 job and up to 3 kids, teens or pets, with no more than 2 kids or teens. What you’ve already added stays.</p>
  <p><a class="button" href="/">Open Kinroot</a></p>
  <p class="small">The web preview is live now. The Android and iPhone apps aren’t in the stores yet. Showing your phone’s calendar and getting notifications come with them.</p>
  </div>
  <img src="/landing/home.png" alt="" width="480" height="240" loading="lazy" />
</section>`;

export function renderPage(page, pages, size) {
  const links = pages.map((p) => `<a href="${p.path}"${p === page ? ' aria-current="page"' : ''}>${escape(p.menu)}</a>`).join('\n      ');
  return `<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${searchTags(page, pageData(page))}
<meta name="theme-color" content="#F8FAFC" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0B1220" media="(prefers-color-scheme: dark)" />
<link rel="icon" href="/favicon.ico" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<style>${STYLES}${page.styles ?? ''}</style>
</head>
<body>
<header>
  <div class="wrap">
    <a class="logo" href="/"><img src="/icon-192.png" alt="" width="36" height="36" style="border-radius:9px" />Kinroot</a>
    <nav aria-label="Pages">
      ${links}
    </nav>
    <a class="button quiet" href="/">Open Kinroot</a>
  </div>
</header>
<main class="wrap">
  <div class="hero">
    <div>
      <h1>${page.heading}</h1>
      <p class="lead">${page.lead}</p>
      <p><a class="button" href="/">Try Kinroot in your browser</a></p>
      <p class="small">No password and no card. All features are free until 31 January 2027.</p>
    </div>
    <div class="stage">${screen(page.screenshot, size(page.screenshot.name), false)}</div>
  </div>
${page.body((shot) => screen(shot, size(shot.name)))}
${OFFER}
  <div class="closing">
    <p><a class="next" href="${page.also.path}">${escape(page.also.text)}</a></p>
    <p class="small">${page.note}</p>
  </div>
</main>
<footer>
  <div class="wrap">
    <nav aria-label="Kinroot">
      <a href="/">Kinroot</a>
      ${links}
      <a href="${ABOUT_URL}">About</a>
      <a href="${PRIVACY_URL}">Privacy</a>
      <a href="${DELETE_URL}">Delete an account</a>
      <a href="mailto:${SUPPORT_EMAIL}">Contact</a>
    </nav>
    <p class="small">Made by <a href="${STUDIO_URL}/">Gurk Studio</a> in Grafton, NSW.</p>
  </div>
</footer>
</body>
</html>
`;
}

/** What the home page says without scripts. The app itself only draws once it knows whether someone is signed in. */
export function homeText(pages) {
  const links = pages.map((p) => `<li><a href="${p.path}">${escape(p.menu)}</a></li>`).join('');
  return `<noscript><main style="max-width:640px;margin:0 auto;padding:32px 20px;font:17px/1.6 system-ui,sans-serif;color:#0F172A;background:#F8FAFC"><h1>Your shifts, your pay and the kids’ day, in one plan</h1><p>${escape(HOME.description)}</p><p>Kinroot needs JavaScript to run. You can read about it here:</p><ul>${links}<li><a href="${ABOUT_URL}">About Kinroot</a></li><li><a href="${PRIVACY_URL}">Privacy policy</a></li></ul></main></noscript>`;
}
