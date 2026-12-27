// Writes dist/sw.js, which keeps the web app itself on the device. It then opens
// at once and without a connection. The pages share one app, so index.html opens
// every address. Household data is never kept here: only the app's own files,
// which are the same for everyone.
//
// To turn this off for everyone, publish a dist/sw.js that only calls
// self.registration.unregister() when it activates.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PAGES } from '../landing/pages.mjs';

const DIST = 'dist';

/** What the app loads. One missing file would stop all of it, so nothing a host might keep to itself. The .ttf fonts are for phones. */
const KEEP = /^\/(_expo\/static|assets)\/.*\.(js|css|woff2|png|svg|webp)$|^\/[a-z0-9-]+\.(png|ico|webmanifest)$/;

const files = readdirSync(DIST, { recursive: true })
  .map((name) => `/${String(name).replaceAll('\\', '/')}`)
  .filter((path) => KEEP.test(path) && statSync(join(DIST, path)).isFile())
  .sort();
if (!files.some((path) => path.endsWith('.js'))) throw new Error('No app script found in dist');

if (!readFileSync(join(DIST, 'index.html'), 'utf8').includes('__EXPO_ROUTER_HYDRATE__=true')) throw new Error('index.html no longer says how it starts, which scripts/sw.template.js changes');

const hash = createHash('sha256');
for (const path of ['/index.html', ...files]) hash.update(path).update(readFileSync(join(DIST, path)));

const worker = readFileSync('scripts/sw.template.js', 'utf8')
  .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 16)))
  .replace("['__PUBLIC_PAGES__']", JSON.stringify(PAGES.map((page) => page.path)))
  .replace("['__FILES__']", JSON.stringify(['/', ...files], null, 2));
writeFileSync(join(DIST, 'sw.js'), worker);
console.log(`sw.js keeps ${files.length + 1} files on the device`);
