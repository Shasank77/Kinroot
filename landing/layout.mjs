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
:root { color-scheme: light dark; --page: #F8FAFC; --card: #FFFFFF; --text: #0F172A; --muted: #475569; --line: #E2E8F0; --main: #0F766E; --on-main: #FFFFFF; --soft: #CFF5EA; --soft-text: #134E4A; }
@media (prefers-color-scheme: dark) { :root { --page: #0B1220; --card: #1E293B; --text: #F1F5F9; --muted: #B4C0D0; --line: #334155; --main: #5EEAD4; --on-main: #0B1220; --soft: #123B38; --soft-text: #D9FBF1; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--page); color: var(--text); font: 400 17px/1.6 Inter, system-ui, sans-serif; -webkit-text-size-adjust: 100%; }
.wrap { max-width: 1040px; margin: 0 auto; padding: 0 20px; }
header .wrap { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 72px; }
.logo { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; color: var(--main); font: 700 24px/1 "Space Grotesk", system-ui, sans-serif; text-decoration: none; }
a { color: var(--main); text-underline-offset: 3px; }
a:focus-visible { outline: 3px solid var(--main); outline-offset: 3px; border-radius: 6px; }
h1, h2, h3 { font-family: "Space Grotesk", system-ui, sans-serif; font-weight: 700; line-height: 1.2; text-wrap: balance; }
h1 { font-size: clamp(32px, 5.4vw, 48px); margin: 0 0 16px; }
h2 { font-size: clamp(24px, 3.4vw, 30px); margin: 0 0 12px; }
h3 { font-size: 19px; margin: 0 0 6px; }
p { margin: 0 0 14px; }
b { font-weight: 600; }
.hero { display: grid; gap: 32px; padding: 24px 0 48px; }
.lead { font-size: 19px; color: var(--muted); }
.hero img { display: block; width: 100%; max-width: 300px; height: auto; margin: 0 auto; border: 1px solid var(--line); border-radius: 28px; }
.button { display: inline-flex; align-items: center; justify-content: center; min-height: 52px; padding: 12px 24px; border-radius: 14px; background: var(--main); color: var(--on-main); font-weight: 600; text-decoration: none; }
.small { font-size: 15px; color: var(--muted); }
.content { max-width: 720px; }
section { margin: 0 0 48px; }
ul { margin: 0 0 14px; padding-left: 22px; }
li { margin-bottom: 8px; }
.steps { list-style: none; counter-reset: step; margin: 24px 0 0; padding: 0; }
.steps li { counter-increment: step; position: relative; padding-left: 56px; margin-bottom: 24px; }
.steps li::before { content: counter(step); position: absolute; left: 0; top: 0; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: var(--soft); color: var(--soft-text); font: 700 18px/1 "Space Grotesk", system-ui, sans-serif; }
.steps h3 { padding-top: 7px; }
.pairs { margin: 0; }
.pairs div { padding: 14px 0; border-top: 1px solid var(--line); }
.pairs dt { font-weight: 600; }
.pairs dd { margin: 2px 0 0; color: var(--muted); }
.example, .offer { background: var(--soft); color: var(--soft-text); border-radius: 20px; padding: 22px; margin: 0 0 16px; }
.example p:last-child { margin-bottom: 0; }
.offer .small { color: inherit; }
.next { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; }
footer { border-top: 1px solid var(--line); padding: 24px 0 40px; }
footer nav { display: flex; flex-wrap: wrap; gap: 0 20px; }
footer nav a { display: inline-flex; align-items: center; min-height: 44px; }
@media (min-width: 800px) {
  .hero { grid-template-columns: 1.4fr 1fr; align-items: center; padding: 40px 0 72px; }
  .pairs div { display: grid; grid-template-columns: 200px 1fr; gap: 20px; }
  .pairs dd { margin: 0; }
}`;

const OFFER = `
<section class="offer" aria-labelledby="offer">
  <h2 id="offer">Try it in your browser</h2>
  <p>Every feature is free until 31 January 2027, Sydney time. After that, the planned free version keeps 1 job and up to 3 kids, teens or pets, with no more than 2 kids or teens. What you’ve already added stays.</p>
  <p><a class="button" href="/">Open Kinroot</a></p>
  <p class="small">The web preview is live now. The Android and iPhone apps aren’t in the stores yet. Showing your phone’s calendar and getting notifications come with them.</p>
</section>`;

export function renderPage(page, pages, image) {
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
<style>${STYLES}</style>
</head>
<body>
<header>
  <div class="wrap">
    <a class="logo" href="/"><img src="/icon-192.png" alt="" width="36" height="36" style="border-radius:9px" />Kinroot</a>
    <a class="next" href="/">Open Kinroot</a>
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
    <img src="/landing/${page.screenshot.file}" alt="${escape(page.screenshot.alt)}" width="${image.width}" height="${image.height}" />
  </div>
  <div class="content">
${page.body}
${OFFER}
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
