import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

const DESCRIPTION =
  "Kinroot keeps a household's day in one place: work and shifts, kids' routines, family events, shopping and a morning brief.";

// Web only: the root HTML for every page during static rendering.
//
// The web app is private, so no page of it belongs in search results. The page people should find
// is the public one at gurkstudio.com.au/kinroot. Search engines have to load a page to see noindex,
// so public/robots.txt must not block them. A route's generateMetadata can't undo this noindex.
export default function Root({ children }: { children: ReactNode }) {
  // Expo puts the app's scripts, styles and fonts in these; without them the page never starts.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>Kinroot</title>
        <meta name="robots" content="noindex" />
        <meta name="description" content={DESCRIPTION} />
        {/* What messaging apps show when someone shares a link to the app. */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Kinroot" />
        <meta property="og:title" content="Kinroot" />
        <meta property="og:description" content={DESCRIPTION} />
        <meta name="twitter:card" content="summary" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: background }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const background = `
body { background-color: #F8FAFC; }
@media (prefers-color-scheme: dark) {
  body { background-color: #0B1220; }
}`;
