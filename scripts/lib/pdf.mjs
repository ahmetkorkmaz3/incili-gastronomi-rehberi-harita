// Pure helpers for scripts/parse-pdf.mjs. They read the text that
// `pdftotext -layout` gives, so column positions matter.

/** Index section header → where the restaurants are and which list they come from. */
const REGIONS = [
  ['İstanbul', 'İstanbul'],
  ['İzmir', 'İzmir'],
  ['Muğla Bodrum', 'Bodrum'],
  ['Muğla Fethiye', 'Fethiye'],
  ['Muğla Marmaris', 'Marmaris'],
  ['Ankara', 'Ankara'],
  ['Antalya', 'Antalya'],
  ['Bursa', 'Bursa'],
  ['Gaziantep', 'Gaziantep'],
  ['Adana', 'Adana'],
  ['Hatay', 'Hatay'],
  ['Kahramanmaraş', 'Kahramanmaraş'],
  ['Malatya', 'Malatya'],
];

/** The province for each region, for geocoding. */
export const PROVINCE = {
  Bodrum: 'Muğla', Fethiye: 'Muğla', Marmaris: 'Muğla',
};

export function sectionOf(header) {
  const h = header.trim();
  const region = REGIONS.find(([prefix]) => h.startsWith(prefix + ' '));
  if (!region) return null;
  const rest = h.slice(region[0].length).trim();
  const list = /Deniz/.test(rest) ? 'deniz' : /Kebap/.test(rest) ? 'et-kebap' : /Meyhane/.test(rest) ? 'meyhane' : 'restoran';
  return { region: region[1], list };
}

const ROW = /^(\S.*?)\s{2,}(\S.*?)\s{2,}([1-5])\s+(\d{1,3})\s*$/;

/**
 * Reads the index pages. Returns one entry for each restaurant:
 * { name, type, pearls, page, region, list }. `page` is the PDF page index
 * (0-based), which is the printed page number.
 */
export function parseIndex(text) {
  const entries = [];
  let section = null;
  let started = false;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    if (/^İsim\s+Tür\s+İnci\s+Sayfa/.test(line)) { started = true; continue; }
    if (/^\s*(Dizin|\d+|İncili Gastronomi Rehberi)\s*$/.test(line)) continue;
    const row = line.match(ROW);
    if (row) {
      if (!section) continue;
      entries.push({
        name: clean(row[1]), type: clean(row[2]), pearls: Number(row[3]), page: Number(row[4]),
        region: section.region, list: section.list,
      });
      continue;
    }
    const s = /^\s{4,}\S/.test(line) && !/\s{3,}\S.*\s{3,}/.test(line) ? sectionOf(line) : null;
    if (s) { section = s; continue; }
    // A name or a type that did not fit on its row goes on to the next line.
    const last = entries.at(-1);
    if (!started || !last) continue;
    if (/^\S/.test(line)) last.name = clean(`${last.name} ${line}`);
    else last.type = clean(`${last.type} ${line}`);
  }
  return entries;
}

export function clean(s) {
  return s.replace(/\s+/g, ' ').trim();
}

/** Uppercase, no spaces, one kind of apostrophe and dash. For comparing names. */
export function key(s) {
  return s.replace(/[’‘`´]/g, "'").replace(/[–—]/g, '-').replace(/\s+/g, '').toLocaleUpperCase('tr');
}

/**
 * Finds each name on the page and reads the block under it.
 * Returns Map<name, { cuisine, phone, hours, price, address, description }>.
 */
export function parsePage(pageText, names) {
  const lines = pageText.split('\n');
  const keys = lines.map(key);
  const starts = [];
  for (const name of names) {
    const k = key(name);
    let at = keys.findIndex((l) => l === k);
    let span = 1;
    if (at < 0) {
      // A long name can sit on two lines.
      at = keys.findIndex((l, i) => l && k.startsWith(l) && key(`${lines[i]} ${lines[i + 1] ?? ''}`) === k);
      span = 2;
    }
    if (at >= 0) starts.push({ name, at, span });
  }
  starts.sort((a, b) => a.at - b.at);

  const result = new Map();
  starts.forEach((s, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].at : footerLine(lines);
    result.set(s.name, parseBlock(lines.slice(s.at + s.span, end)));
  });
  return result;
}

/** The line where the page footer ("Restoranlar  İSTANBUL") starts. */
function footerLine(lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].trim()) continue;
    return /Restoran|Meyhane|İS\s?TA|\s{6,}\S/.test(lines[i]) && lines[i].trim().length < 80 ? i : i + 1;
  }
  return lines.length;
}

export function parseBlock(lines) {
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  let cuisine = '';
  if (i < lines.length && !/Rezervasyon|Fiyat Aralığı/.test(lines[i])) cuisine = clean(lines[i++]);

  // The header has two columns: phone, hours and price on the left, the address on the right.
  const head = [];
  while (i < lines.length && !lines[i].trim()) i++;
  const first = lines[i] ?? '';
  const m = first.match(/^(\s*\S.*?)(\s{3,})(\S.*)$/);
  const addrCol = m ? m[1].length + m[2].length : 999;
  let sawPrice = false;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) break;
    const indent = line.length - line.trimStart().length;
    if (sawPrice && indent < addrCol - 3) break; // the description starts
    head.push(line);
    if (/Fiyat Aralığı/.test(line)) sawPrice = true;
  }

  let phone = '', price = '';
  const hours = [], address = [];
  for (const line of head) {
    const indent = line.length - line.trimStart().length;
    let left = '', right = '';
    if (indent >= addrCol - 3) right = line.trim();
    else [left, right = ''] = line.trim().split(/\s{3,}/);
    if (right) address.push(right);
    if (!left) continue;
    if (/^(Rezervasyon|Telefon)/.test(left)) phone = clean(left.replace(/^(Rezervasyon|Telefon):?/, ''));
    else if (/^Fiyat Aralığı/.test(left)) price = (left.match(/₺+/) ?? [''])[0];
    else hours.push(clean(left));
  }

  const description = joinParagraph(lines.slice(i).map((l) => l.trim()).filter(Boolean));
  return { cuisine, phone, hours, price, address: clean(address.join(' ')), description };
}

/** Joins wrapped lines. A word broken with a hyphen at the end of a line is put back together. */
export function joinParagraph(lines) {
  let out = '';
  for (const line of lines) {
    if (!out) out = line;
    else if (/[a-zçğıöşü]-$/i.test(out) && /^[a-zçğıöşü]/.test(line)) out = out.slice(0, -1) + line;
    else out += ' ' + line;
  }
  return out;
}
