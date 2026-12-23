import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

// Web only: the root HTML for every page during static rendering.
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>Kinroot</title>
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: background }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const background = `
body { background-color: #F8FAFC; }
@media (prefers-color-scheme: dark) {
  body { background-color: #0B1220; }
}`;
