// Finds coordinates for the restaurants in data/parsed.json with Nominatim
// (OpenStreetMap). Writes data/geocode.json as it goes, so you can stop it and
// run it again: it skips the restaurants it already found.
//
//   node scripts/geocode.mjs           # only the ones not in data/geocode.json
//   node scripts/geocode.mjs --retry   # also the ones it could not find before
//   node scripts/geocode.mjs --redo street  # again for street, district and none
//
// Nominatim allows one request per second. 550 restaurants take 15–30 minutes.
// Each result has a `precision`:
//   poi      the restaurant itself is on OpenStreetMap
//   address  the street address
//   street   the street, without the door number
//   district only the district centre: fix these in data/overrides.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PROVINCE } from './lib/pdf.mjs';
import { idOf } from './lib/id.mjs';

const parsedUrl = new URL('../data/parsed.json', import.meta.url);
const cacheUrl = new URL('../data/geocode.json', import.meta.url);
const parsed = JSON.parse(readFileSync(parsedUrl, 'utf8'));
const cache = existsSync(cacheUrl) ? JSON.parse(readFileSync(cacheUrl, 'utf8')) : {};
const retry = process.argv.includes('--retry');
// --redo district: geocode again everything at this precision or worse.
const RANK = ['poi', 'address', 'street', 'district', 'none'];
const redoAt = process.argv.includes('--redo') ? process.argv[process.argv.indexOf('--redo') + 1] : null;

const UA = 'incili-harita-geocoder/1.0';
let last = 0;

async function search(q) {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=tr&accept-language=tr&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Nominatim ${res.status} for ${q}`);
  return res.json();
}

const fold = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

/** Only keep a result in the right province. */
function inProvince(hit, province) {
  const a = hit.address ?? {};
  const where = fold([a.province, a.state, a.city, hit.display_name].filter(Boolean).join(' '));
  return where.includes(fold(province));
}

function district(address) {
  const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
  return (parts.at(-1) ?? '').split('/')[0];
}

/** The address without the door number and flat. */
function street(address) {
  return address
    .split(',')
    .map((s) => s.trim())
    .filter((s) => !/^(No|D|Daire|Kat|Kapı|İç Kapı)\b/i.test(s))
    .join(', ')
    .replace(/\s*No\s*:?\s*[\w/-]+.*?(?=,|$)/gi, '');
}

function titleCase(s) {
  return s.toLocaleLowerCase('tr').replace(/(^|[\s(&-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('tr'));
}

/** Writes out the short forms as OpenStreetMap names streets: "Dilhayat Sokağı", "Nispetiye Caddesi". */
export function expand(address) {
  return address
    .replace(/\bCad\.?(?=\s|,|$)/g, 'Caddesi')
    .replace(/\bSok\.?(?=\s|,|$)/g, 'Sokağı')
    .replace(/\bSk\.?(?=\s|,|$)/g, 'Sokağı')
    .replace(/\bMah\.?(?=\s|,|$)/g, 'Mahallesi')
    .replace(/\bBulv?\.?(?=\s|,|$)/g, 'Bulvarı')
    .replace(/\bBlv\.?(?=\s|,|$)/g, 'Bulvarı');
}

/** The neighbourhood ("… Mah.") in the address, if there is one. */
function neighbourhood(address) {
  const m = address.match(/([^,]*?)\s+Mah\b/);
  return m ? m[1].trim() : '';
}

/** Does the place name look like the restaurant name? */
function sameName(hit, name) {
  const a = fold(hit.name ?? '').replace(/[^a-z0-9]/g, '');
  const b = fold(name).replace(/[^a-z0-9]/g, '');
  if (!a || !b) return false;
  const first = fold(name).split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
  return a.includes(b) || b.includes(a) || (first.length >= 4 && a.startsWith(first));
}

async function geocode(r) {
  const province = PROVINCE[r.region] ?? r.region;
  const place = r.region === province ? province : `${r.region}, ${province}`;
  const d = district(r.address);
  const n = neighbourhood(r.address);
  const full = expand(r.address);
  const tries = [
    ['poi', `${titleCase(r.name)}, ${d}, ${province}`],
    ['poi', `${titleCase(r.name)}, ${place}`],
    ['address', `${r.address}, ${place}`],
    ...(full !== r.address ? [['address', `${full}, ${place}`]] : []),
    ['street', `${expand(street(r.address))}, ${place}`],
    ...(n ? [['district', `${n} Mahallesi, ${d}, ${place}`]] : []),
    ['district', `${d}, ${place}`],
  ];
  for (const [precision, q] of tries) {
    const hits = (await search(q)).filter((h) => inProvince(h, province));
    // For a name search, only accept a place with a name like the restaurant's.
    const hit = precision === 'poi'
      ? hits.find((h) => ['amenity', 'shop', 'tourism', 'leisure', 'building'].includes(h.category) && sameName(h, r.name))
      : hits[0];
    if (hit) return { lat: Number(Number(hit.lat).toFixed(6)), lng: Number(Number(hit.lon).toFixed(6)), precision, query: q, found: hit.display_name };
  }
  return { precision: 'none' };
}

let done = 0;
for (const r of parsed) {
  const id = idOf(r);
  const old = cache[id];
  const redo = redoAt && old && RANK.indexOf(old.precision) >= RANK.indexOf(redoAt);
  if (old && !redo && (old.precision !== 'none' || !retry)) continue;
  try {
    cache[id] = { name: r.name, ...(await geocode(r)) };
  } catch (err) {
    console.error(String(err));
    break;
  }
  writeFileSync(cacheUrl, JSON.stringify(cache, null, 2) + '\n');
  done++;
  if (done % 10 === 0) console.log(`${done} done, last: ${r.name} → ${cache[id].precision}`);
}

const tally = {};
for (const v of Object.values(cache)) tally[v.precision] = (tally[v.precision] ?? 0) + 1;
console.log('Finished.', tally);
