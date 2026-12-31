// Checks what search engines and the app stores will see: lengths, tags, structured data,
// links and claims. Prints every count. Part of build:web, so CI runs it too.
// For the store text alone, without a build: node scripts/check-search.mjs --text
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { HOME, SITE_URL } from '../landing/config.mjs';
import { PAGES } from '../landing/pages.mjs';

const problems = [];
const check = (ok, message) => ok || problems.push(message);
/** People see characters, so count those and not UTF-16 units. */
const length = (text) => [...text].length;

function limit(name, text, max) {
  const count = length(text);
  console.log(`${String(count).padStart(5)} / ${String(max).padEnd(4)} ${name}`);
  check(count > 0 && count <= max, `${name} is ${count} characters, and the most is ${max}`);
}

/** Things Kinroot must not claim anywhere public. */
const NEVER = [/@gmail\.com/i, /aggregateRating|reviewCount|ratingValue/i, /#1|\bbest\b|award-winning|top-rated/i, /A?\$\d+(\.\d\d)? (a|per) (month|year)/i];

// --- Store text -----------------------------------------------------------

const doc = readFileSync('docs/aso-metadata.md', 'utf8');
const fields = Object.fromEntries([...doc.matchAll(/^- (.+) \(max (\d+)\): `(.+)`$/gm)].map(([, name, max, text]) => [name, { max: Number(max), text }]));
const description = doc.match(/play-description:start -->\n```text\n([\s\S]*?)\n```/)?.[1] ?? '';

console.log('Store text');
check(Object.keys(fields).length === 8, `Expected 8 store fields, found ${Object.keys(fields).length}`);
for (const [name, { max, text }] of Object.entries(fields)) limit(name, text, max);
limit('Google Play full description', description, 4000);

for (const name of ['Title, main', 'Title, A/B variant', 'Name', 'Subtitle']) {
  check(!/\b(best|free|top|new|sale)\b|#1/i.test(fields[name]?.text ?? ''), `${name} has a word the stores ban`);
}
const words = (text) => text.toLowerCase().replaceAll("'", '').split(/[^a-z]+/).filter((word) => word.length > 1);
/** "tasks" and "task" are the same word to Apple. */
const stem = (word) => word.replace(/s$/, '');
const keywords = fields.Keywords?.text ?? '';
const used = new Set(words(`${fields.Name?.text} ${fields.Subtitle?.text}`).map(stem));
const keys = keywords.split(',').map(stem);
check(!/\s/.test(keywords), 'Keywords have a space');
check(new Set(keys).size === keys.length, 'Keywords repeat a word');
check(!keys.some((key) => used.has(key)), `Keywords repeat a word from the name or subtitle: ${keys.filter((key) => used.has(key))}`);
for (const text of [description, ...Object.values(fields).map((field) => field.text)]) {
  for (const never of NEVER) check(!never.test(text), `Store text matches ${never}`);
}

// --- Built pages ----------------------------------------------------------

if (!process.argv.includes('--text')) {
  const read = (path) => readFileSync(`dist${path}`, 'utf8');
  const unescape = (text) => text.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&');
  /** The one value a tag has on a page. */
  const only = (html, pattern, name) => {
    const found = [...html.matchAll(pattern)];
    check(found.length === 1, `${name}: found ${found.length}, expected 1`);
    return unescape(found[0]?.[1] ?? '');
  };

  const pages = [
    { path: '/', file: '/index.html', ...HOME },
    { path: '/', file: '/welcome.html', ...HOME },
    ...PAGES.map((page) => ({ ...page, file: `${page.path}.html` })),
  ];
  for (const page of pages) {
    console.log(`\n${page.file}`);
    const html = read(page.file);
    const at = (tag) => `${page.file} ${tag}`;
    const meta = (key) => only(html, new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`, 'g'), at(key));
    const title = only(html, /<title>([^<]*)<\/title>/g, at('title'));
    limit('title', title, 60);
    limit('description', meta('description'), 155);
    limit('og:title', meta('og:title'), 60);
    limit('og:description', meta('og:description'), 155);
    limit('twitter:title', meta('twitter:title'), 60);
    limit('twitter:description', meta('twitter:description'), 155);
    check(title === page.title, at('title is not the one written for it'));
    check(only(html, /<link rel="canonical" href="([^"]*)"/g, at('canonical')) === `${SITE_URL}${page.path}`, at('canonical is wrong'));
    check(meta('og:url') === `${SITE_URL}${page.path}`, at('og:url is wrong'));
    check(meta('twitter:card') === 'summary_large_image', at('twitter:card is wrong'));
    for (const image of [meta('og:image'), meta('twitter:image')]) check(existsSync(`dist${new URL(image).pathname}`), at(`${image} is missing`));
    check(/<html[^>]* lang="en-AU"/.test(html), at('is not lang="en-AU"'));
    check(!html.includes('noindex'), at('has noindex'));
    for (const never of NEVER) check(!never.test(html.replace(/<style[\s\S]*?<\/style>/g, '')), at(`matches ${never}`));

    const data = JSON.parse(only(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, at('structured data')));
    check(data['@context'] === 'https://schema.org', at('structured data has no schema.org context'));
    if (page.path === '/') {
      for (const key of ['name', 'url', 'description', 'applicationCategory', 'operatingSystem', 'offers']) check(data[key], at(`structured data has no ${key}`));
      check(data['@type'] === 'SoftwareApplication' && data.offers.price === '0' && data.offers.priceCurrency === 'AUD', at('structured data is not the app'));
    } else {
      check(data['@type'] === 'WebPage' && data.url === `${SITE_URL}${page.path}`, at('structured data is not the page'));
      check((html.match(/<h1[ >]/g) ?? []).length === 1, at('needs one h1'));
      check(!/<script(?! type="application\/ld\+json")/.test(html), at('should have no scripts'));
    }
    for (const [, link] of html.matchAll(/(?:href|src|srcset)="(\/[^"/][^"]*|\/)"/g)) {
      const path = link === '/' ? '/index.html' : link;
      check(existsSync(`dist${path}`) || existsSync(`dist${path}.html`), at(`links to ${link}, which isn't there`));
    }
  }

  // The app itself stays out of search.
  const publicFiles = new Set(pages.map((page) => page.file.slice(1)));
  const others = readdirSync('dist', { recursive: true }).map((name) => String(name).replaceAll('\\', '/')).filter((name) => name.endsWith('.html') && !publicFiles.has(name));
  check(others.includes('404.html') && others.length > 10, 'The app pages are missing');
  for (const name of others) check(read(`/${name}`).includes('content="noindex"'), `${name} has no noindex`);

  const sitemap = [...read('/sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, url]) => url);
  check(JSON.stringify(sitemap) === JSON.stringify([`${SITE_URL}/`, ...PAGES.map((page) => `${SITE_URL}${page.path}`)]), 'sitemap.xml does not list the public pages');
  check(read('/robots.txt').includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt has no sitemap');
  const worker = read('/sw.js');
  for (const page of PAGES) check(worker.includes(`"${page.path}"`), `sw.js would open the app instead of ${page.path}`);
  console.log(`\n${others.length} app pages keep noindex. The sitemap lists ${sitemap.length} pages.`);
}

if (problems.length) {
  console.error(`\n${problems.length} problems:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  process.exit(1);
}
console.log('\nAll limits, tags and links are fine.');
