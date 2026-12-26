import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import included from '../../../assets/fonts/web/symbols.json';

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? (entry.name === '__tests__' ? [] : sources(join(dir, entry.name))) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
}

it('has every icon in the small font for the web', () => {
  const files = sources(join(__dirname, '..', '..')).map((file) => readFileSync(file, 'utf8'));
  const used = new Set(files.flatMap((text) => [...text.matchAll(/\bandroid: '[a-z0-9_]+', web: '([a-z0-9_]+)'/g)].map((m) => m[1])));
  expect(used.size).toBeGreaterThan(30);
  // Something missing? Run scripts/web-fonts.py.
  expect([...used].filter((name) => !(included as string[]).includes(name))).toEqual([]);
  // The one from expo-symbols holds every icon there is, close to a megabyte.
  const direct = files.filter((text) => /import \{[^}]*SymbolView\b[^}]*\} from 'expo-symbols'/.test(text));
  expect(direct).toHaveLength(1);
});
