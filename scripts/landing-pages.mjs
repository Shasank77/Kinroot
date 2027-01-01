// Adds the public pages to dist: the home page's search tags, the pages in landing/,
// robots.txt and sitemap.xml. Everything else in the web app keeps its noindex.
// Runs after web-fallback.mjs, so 404.html, which opens the private pages, keeps noindex too.
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

import { SITE_URL } from '../landing/config.mjs';
import { homeTags, homeText, renderPage } from '../landing/layout.mjs';
import { PAGES } from '../landing/pages.mjs';

const DIST = 'dist';

/** Changes one thing in the app's page, and stops the build if src/app/+html.tsx no longer has it. */
function swap(html, pattern, text) {
  const found = html.match(new RegExp(pattern.source, 'g')) ?? [];
  if (found.length !== 1) throw new Error(`Expected one ${pattern} in the app's page, found ${found.length}`);
  return html.replace(pattern, () => text);
}

// Signed-out visitors go from / to /welcome inside the app, so both are the home page to a search engine.
for (const name of ['index', 'welcome']) {
  const path = `${DIST}/${name}.html`;
  let html = readFileSync(path, 'utf8');
  html = swap(html, /<meta name="robots" content="noindex"\/>/, '');
  html = swap(html, /<meta name="description"[^>]*>/, '');
  html = html.replace(/<meta (property="og:|name="twitter:)[^>]*>/g, '');
  html = swap(html, /<title>[^<]*<\/title>/, homeTags());
  html = swap(html, /<body>/, `<body>${homeText(PAGES)}`);
  writeFileSync(path, html);
}

/** Width and height from a WebP file, so the page keeps room for the picture. */
function webpSize(path) {
  const file = readFileSync(path);
  if (file.toString('latin1', 12, 16) !== 'VP8 ') throw new Error(`${path} should be a plain lossy WebP`);
  return { width: file.readUInt16LE(26) & 0x3fff, height: file.readUInt16LE(28) & 0x3fff };
}

for (const page of PAGES) {
  writeFileSync(`${DIST}${page.path}.html`, renderPage(page, PAGES, (name) => webpSize(`public/landing/${name}.webp`)));
}

const FONTS = { SpaceGrotesk_700Bold: 'heading', Inter_400Regular: 'text', Inter_600SemiBold: 'text-strong' };
for (const [from, to] of Object.entries(FONTS)) copyFileSync(`assets/fonts/web/${from}.woff2`, `${DIST}/landing/${to}.woff2`);

copyFileSync('assets/images/picture-home.png', `${DIST}/landing/home.png`);

writeFileSync(
  `${DIST}/robots.txt`,
  `# The app's private pages have a noindex tag. Search engines must be able to load a page
# to see that tag, so nothing is blocked here.
User-agent: *
Disallow:

Sitemap: ${SITE_URL}/sitemap.xml
`,
);

const newest = PAGES.map((page) => page.updated).sort().at(-1);
const entries = [{ path: '/', updated: newest }, ...PAGES].map(({ path, updated }) => `  <url><loc>${SITE_URL}${path}</loc><lastmod>${updated}</lastmod></url>`);
writeFileSync(
  `${DIST}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`,
);

console.log(`Public pages: / ${PAGES.map((page) => page.path).join(' ')} (${readdirSync(`${DIST}/landing`).length} files in /landing)`);
