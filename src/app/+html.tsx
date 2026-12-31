import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

const DESCRIPTION =
  "Your shifts, your pay and the kids’ day, in one plan. Kinroot also keeps family events, tasks, shopping and a morning brief.";

// Web only: the root HTML for every page during static rendering.
//
// The web app is private, so its pages stay out of search results. scripts/landing-pages.mjs takes
// this noindex off the home page only, and adds the public pages in landing/. Search engines have to
// load a page to see noindex, so robots.txt must not block them. A route's generateMetadata can't
// undo this noindex.
export default function Root({ children }: { children: ReactNode }) {
  // Expo puts the app's scripts, styles and fonts in these; without them the page never starts.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en-AU" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>Kinroot</title>
        <meta name="robots" content="noindex" />
        <meta name="description" content={DESCRIPTION} />
        {/* Lets someone add Kinroot to their Home Screen, where it opens full screen like an app. */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Kinroot" />
        <meta name="theme-color" content="#F8FAFC" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#0B1220" media="(prefers-color-scheme: dark)" />
        {/* What messaging apps show when someone shares a link to the app. */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Kinroot" />
        <meta property="og:title" content="Kinroot" />
        <meta property="og:description" content={DESCRIPTION} />
        <meta name="twitter:card" content="summary" />
        <script dangerouslySetInnerHTML={{ __html: chosenTheme }} />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

// Before anything is drawn, so someone who chose dark never sees a white flash. See src/lib/appearance.ts.
const chosenTheme = `
try {
  var theme = localStorage.getItem('kinroot-appearance');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch (e) {}`;

// Safari on iPhone zooms the page in when a text box has text under 16px, and stays zoomed.
const styles = `
body { background-color: #F8FAFC; overscroll-behavior-y: none; }
@media (prefers-color-scheme: dark) {
  body { background-color: #0B1220; }
}
html[data-theme="light"] body { background-color: #F8FAFC; }
html[data-theme="dark"] body { background-color: #0B1220; }
html { color-scheme: light; --accent: #0F766E; --shade: rgba(15, 23, 42, 0.05); }
@media (prefers-color-scheme: dark) {
  html { color-scheme: dark; --accent: #5EEAD4; --shade: rgba(248, 250, 252, 0.07); }
}
html[data-theme="light"] { color-scheme: light; --accent: #0F766E; --shade: rgba(15, 23, 42, 0.05); }
html[data-theme="dark"] { color-scheme: dark; --accent: #5EEAD4; --shade: rgba(248, 250, 252, 0.07); }
body { accent-color: var(--accent); }
input, textarea { caret-color: var(--accent); }
::selection { background-color: #0F766E; color: #FFFFFF; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; scroll-margin: 8px; }
input:focus-visible, textarea:focus-visible { outline-offset: -1px; }
[role="heading"][aria-level="2"] { text-wrap-style: balance; }
[dir="auto"]:not([role="heading"]) { text-wrap-style: pretty; }
/* Shades what a mouse is on. An image, so it goes over whatever colour is there. Taps are in ui/Press.tsx. */
@media (hover: hover) {
  :where([role="button"], [role="link"]) { border-radius: 8px; }
  :is([role="button"], [role="link"], [role="radio"], [role="checkbox"]):not([aria-disabled="true"], [tabindex="-1"]):hover { background-image: linear-gradient(var(--shade), var(--shade)); }
}
@supports (-webkit-touch-callout: none) {
  input, textarea, select { font-size: 16px !important; }
}`;
