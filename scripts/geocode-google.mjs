// Finds coordinates for the restaurants in data/parsed.json with the Google Places API (Text Search).
// It is more exact than Nominatim for Turkish restaurants. Writes data/geocode.json, like geocode.mjs.
//
//   1. Put the key in .env:  GOOGLE_MAPS_KEY=...   (never commit .env)
//   2. node scripts/geocode-google.mjs            # the ones Google did not do yet
//      node scripts/geocode-google.mjs --redo     # all of them again
//
// The key is only for this script. It does not go into the site: the site reads only
// public/data/restaurants.json and sends no request to Google. Run this once for each new book.
// One request for each restaurant: about 550 requests. Check the price in the Google Cloud console.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PROVINCE } from './lib/pdf.mjs';
import { idOf } from './lib/id.mjs';
import { precisionOf, sameProvince } from './lib/google.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
const KEY = process.env.GOOGLE_MAPS_KEY;
if (!KEY) {
  console.error('No GOOGLE_MAPS_KEY. Add it to the .env file: GOOGLE_MAPS_KEY=...');
  process.exit(1);
}

const parsed = JSON.parse(readFileSync('data/parsed.json', 'utf8'));
const cacheFile = 'data/geocode.json';
const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
const redo = process.argv.includes('--redo');

async function searchText(textQuery) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types',
    },
    body: JSON.stringify({ textQuery, languageCode: 'tr', regionCode: 'TR', pageSize: 3 }),
  });
  if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).places ?? [];
}

async function geocode(r) {
  const province = PROVINCE[r.region] ?? r.region;
  const place = r.region === province ? province : `${r.region}, ${province}`;
  const query = `${r.name}, ${r.address}, ${place}`;
  const hit = (await searchText(query)).find((p) => sameProvince(p.formattedAddress ?? '', province));
  if (!hit) return null;
  return {
    lat: Number(hit.location.latitude.toFixed(6)),
    lng: Number(hit.location.longitude.toFixed(6)),
    precision: precisionOf(hit.types ?? []),
    source: 'google',
    placeId: hit.id,
    query,
    found: `${hit.displayName?.text ?? ''}, ${hit.formattedAddress ?? ''}`,
  };
}

const todo = parsed.filter((r) => redo || cache[idOf(r)]?.source !== 'google');
console.log(`${todo.length} restaurants to look up.`);
let done = 0;
let missed = 0;
let failed = null;

// Five requests at a time.
const queue = [...todo];
async function worker() {
  while (queue.length && !failed) {
    const r = queue.shift();
    const id = idOf(r);
    try {
      const g = await geocode(r);
      if (g) cache[id] = { name: r.name, ...g };
      else missed++;
    } catch (err) {
      failed = err;
      return;
    }
    if (++done % 50 === 0) {
      writeFileSync(cacheFile, JSON.stringify(cache, null, 2) + '\n');
      console.log(`${done} / ${todo.length}`);
    }
  }
}
await Promise.all(Array.from({ length: 5 }, worker));
writeFileSync(cacheFile, JSON.stringify(cache, null, 2) + '\n');

if (failed) {
  console.error(String(failed));
  process.exit(1);
}
const tally = {};
for (const v of Object.values(cache)) tally[`${v.source ?? 'nominatim'} ${v.precision}`] = (tally[`${v.source ?? 'nominatim'} ${v.precision}`] ?? 0) + 1;
console.log(`Finished. Google found nothing in the right province for ${missed}. These keep the Nominatim result.`, tally);
