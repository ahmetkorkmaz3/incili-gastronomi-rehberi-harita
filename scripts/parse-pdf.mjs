// Reads the İncili Gastronomi Rehberi PDF and writes data/parsed.json.
// Needs poppler (`brew install poppler`) for pdftotext.
//
//   node scripts/parse-pdf.mjs /path/to/igr.pdf
//
// The index ("Dizin") at the back of the book lists every restaurant with its
// type, pearl count and page. We read the index first, then find each name on
// its page and read the block under it: cuisine, phone, hours, price, address.
// The description text of the book is not saved.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { key, parseIndex, parsePage } from './lib/pdf.mjs';
import { displayName } from './lib/build.mjs';

const pdf = process.argv[2];
if (!pdf) {
  console.error('Usage: node scripts/parse-pdf.mjs /path/to/igr.pdf');
  process.exit(1);
}

const text = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
// pdftotext puts a form feed between pages. pages[0] is PDF page 1.
const pages = text.split('\f');

const indexStart = pages.findIndex((p) => /^\s*Dizin\s*$/m.test(p) && /İsim\s+Tür\s+İnci\s+Sayfa/.test(p));
if (indexStart < 0) throw new Error('Could not find the index (Dizin) pages.');
const entries = parseIndex(pages.slice(indexStart).join('\n'));

// The printed page number is one less than the PDF page number.
const byPage = new Map();
for (const e of entries) {
  const list = byPage.get(e.page) ?? [];
  list.push(e);
  byPage.set(e.page, list);
}

const out = [];
const missing = [];
for (const [page, list] of byPage) {
  const found = parsePage(pages[page], list.map((e) => e.name));
  for (const e of list) {
    const block = found.get(e.name);
    if (!block) {
      missing.push(`${e.name} (sayfa ${page})`);
      continue;
    }
    // The description is the text of the book. We use it only to spell the name as the book does,
    // and we do not save it: data/parsed.json goes into the repository.
    const { description, ...rest } = block;
    out.push({ ...e, ...rest, displayName: displayName(e.name, description), cuisine: block.cuisine || e.type });
  }
}

// The "Yeni Açılanlar" pages list the places that opened in 2026. They sit just before the index.
const newStart = pages.findIndex((p, i) => i > 250 && /^\s*Yeni Açılanlar\s*$/m.test(p));
const newLines = new Set(
  newStart < 0 ? [] : pages.slice(newStart, indexStart).flatMap((p) => p.split('\n').map(key)),
);
for (const r of out) r.isNew = newLines.has(key(r.name));

out.sort((a, b) => a.page - b.page || a.name.localeCompare(b.name, 'tr'));
writeFileSync(new URL('../data/parsed.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');

const counts = {};
for (const r of out) counts[r.pearls] = (counts[r.pearls] ?? 0) + 1;
console.log(`Index rows: ${entries.length}. Parsed: ${out.length}. New: ${out.filter((r) => r.isNew).length}.`, counts);
if (missing.length) console.warn(`Not found on their page (${missing.length}):\n  ${missing.join('\n  ')}`);
