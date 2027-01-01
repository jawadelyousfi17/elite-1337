import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Keep Font Awesome's full SVG metadata out of the leaderboard bundle.
const icons = createRequire(import.meta.url)('@fortawesome/fontawesome-free/metadata/icon-families.json');
const solid = Object.entries(icons).filter(([, icon]) =>
  icon.familyStylesByLicense.free.some(style => style.family === 'classic' && style.style === 'solid'));
const glyphs = Object.fromEntries(solid.map(([name, icon]) => [name, String.fromCodePoint(parseInt(icon.unicode, 16))]));
const terms = Object.fromEntries(solid.map(([name, icon]) => [name, [...new Set([name.replaceAll('-', ' '), ...icon.search.terms, ...(icon.aliases?.names ?? [])])].join(' ')]));
for (const [file, data] of [['glyphs', glyphs], ['terms', terms]]) {
  writeFileSync(new URL('../src/lib/badge-' + file + '.json', import.meta.url), JSON.stringify(data, null, 2) + '\n');
}
