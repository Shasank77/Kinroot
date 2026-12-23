// Pages such as /event/123 have no file of their own in a static web build.
// Web hosts answer those with 404.html, so give them the app, which then opens
// the page in the address bar. It shows "This page doesn't exist" itself.
import { copyFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');
