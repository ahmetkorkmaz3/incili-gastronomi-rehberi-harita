// Builds public/data/restaurants.json from:
//   data/parsed.json     what scripts/parse-pdf.mjs read from the book
//   data/geocode.json    what scripts/geocode.mjs found on the map
//   data/overrides.json  values you set by hand, by slug: { "aheste-istanbul": { "lat": 41.03, "lng": 28.97 } }
//   data/ids.json        the number of each restaurant. New restaurants get the next number.
//
// The numbers go into links and saved marks, so a restaurant keeps its number from one year to the next.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { idOf } from './lib/id.mjs';
import { buildRestaurant } from './lib/build.mjs';

const read = (p, empty) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : empty);
const parsed = read('data/parsed.json', null);
if (!parsed) {
  console.error('No data/parsed.json. Run: npm run parse -- /path/to/igr.pdf');
  process.exit(1);
}
const geo = read('data/geocode.json', {});
const overrides = read('data/overrides.json', {});
const ids = read('data/ids.json', {});

let next = Math.max(0, ...Object.values(ids)) + 1;
const out = [];
const noPlace = [];
for (const p of parsed) {
  const slug = idOf(p);
  ids[slug] ??= next++;
  const r = buildRestaurant(p, String(ids[slug]), geo[slug], overrides[slug]);
  if (r) out.push(r);
  else noPlace.push(`${slug}: ${p.address}`);
}

out.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
writeFileSync('data/ids.json', JSON.stringify(ids, null, 2) + '\n');
writeFileSync('public/data/restaurants.json', JSON.stringify(out, null, 2) + '\n');

const tally = (key) => Object.entries(Object.groupBy(out, (r) => r[key])).map(([k, v]) => `${k}: ${v.length}`).join(', ');
console.log(`Total: ${out.length} restaurants on the map.`);
console.log(`  Pearls: ${tally('category')}`);
console.log(`  Precision: ${tally('precision')}`);
if (noPlace.length) {
  const shown = noPlace.slice(0, 15).join('\n  ');
  const more = noPlace.length > 15 ? `\n  … and ${noPlace.length - 15} more` : '';
  console.warn(`No position (${noPlace.length}). Run npm run geocode, or add lat and lng to data/overrides.json:\n  ${shown}${more}`);
}
