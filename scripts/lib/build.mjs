// Pure helpers for scripts/merge.mjs.

/** Words that stay lower case inside a name. */
const SMALL = new Set(['ve', 'ile', 'de', 'da', 'by', 'di', 'e', 'la', 'le', 'del', 'of', 'the']);

/** Foreign words with an "I" that is an "i", not a Turkish "ı". */
const FOREIGN = /^(PIZZ|PIZZERIA|BISTRO|CUCINA|VINO|ITALIA|MILANO|SUSHI|PIATTO|TRATTORIA|OSTERIA|RISTORANTE|CAFFE|DI|IL|MARINA|BAR|GRILL|KITCHEN|DINING|HOUSE|ASIAN|INTERNATIONAL|SEAFOOD|ISTANBUL|IZMIR|PARIS|LIMA|PERU|THAI|ROOF|MIRA|CASA|NIKO|NOBU|AIDA|AILA|ISOKYO|ITSUMI|MIYABI|KUSHIMOTO|SHISHI|SPAGHETTI|PASTA|FISCHER|HEILBRONN|VILLA|VIP)/;

/** Lower case for one word written in capitals. The book writes both "ı" and a foreign "i" as "I". */
function lowerWord(w) {
  if (!/I/.test(w)) return w.toLocaleLowerCase('tr');
  const turkish = /[ÇĞİÖŞÜ]/.test(w);
  const back = /[AOU]/.test(w);
  const dotless = turkish || (back && !FOREIGN.test(w) && !/[WXQ]/.test(w));
  return dotless ? w.toLocaleLowerCase('tr') : w.replace(/I/g, 'i').toLocaleLowerCase('tr');
}

/** "HERİSE İSTANBUL" → "Herise İstanbul". The book writes names in capitals. */
export function titleCase(name) {
  return name
    .split(/(\s+|-|\/|\(|&)/)
    .map((raw, i) => {
      const w = lowerWord(raw);
      if (i > 0 && SMALL.has(w)) return w;
      const at = w.search(/\p{L}/u);
      return at < 0 ? w : w.slice(0, at) + w[at].toLocaleUpperCase('tr') + w.slice(at + 1);
    })
    .join('');
}

/** A loose pattern for the name: any case, and "I" can be "ı", "i" or "İ". */
function namePattern(name) {
  const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = [...name.trim()].map((c) => {
    if (/\s/.test(c)) return '\\s+';
    if (/[’']/.test(c)) return "[’']";
    if (c === 'I' || c === 'İ') return '[IıiİI]';
    const lo = c.toLocaleLowerCase('tr');
    return lo === c ? esc(c) : `[${esc(c)}${esc(lo)}]`;
  });
  return new RegExp(`(?<![\\p{L}])${parts.join('')}(?![\\p{L}])`, 'u');
}

/**
 * The name as the description writes it, when it is there ("Sunset Grill & Bar").
 * Otherwise the name in title case.
 */
export function displayName(name, description = '') {
  const m = description.match(namePattern(name));
  // A description in capitals tells us nothing.
  if (m && m[0] !== m[0].toLocaleUpperCase('tr')) return m[0].replace(/\s+/g, ' ');
  return titleCase(name);
}

/** The last part of the address: "Kuruçeşme Cad. No:19, Beşiktaş" → "Beşiktaş". */
export function districtOf(address) {
  const last = address.split(',').map((s) => s.trim()).filter(Boolean).at(-1) ?? '';
  return /\d/.test(last) ? '' : last.split('/')[0].trim();
}

/**
 * The district from a Google address: "…, 34430 Beyoğlu/İstanbul, Türkiye" → "Beyoğlu".
 * Gives '' when the address has no "District/Province" part.
 */
export function districtFromGoogle(found = '', province = '') {
  const fold = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
  for (const part of found.split(',').map((s) => s.trim()).reverse()) {
    const m = part.match(/^(?:\d{5}\s+)?([^/\d]+)\/(.+)$/);
    if (m && fold(m[2]).includes(fold(province))) return m[1].trim();
  }
  return '';
}

/** Regions that are a district themselves (Bodrum, Fethiye, Marmaris). There the book's neighbourhood is more useful. */
const DISTRICT_REGIONS = new Set(['Bodrum', 'Fethiye', 'Marmaris']);

const SECTION = new Set(['restoran', 'deniz', 'et-kebap', 'meyhane']);

/**
 * One restaurant for the site, or null when it has no position.
 * `override` wins over the geocode result: a hand-set lat and lng count as 'manual'.
 */
export function buildRestaurant(p, id, geo = {}, override = {}) {
  const manual = override.lat != null && override.lng != null;
  const lat = manual ? override.lat : geo.lat;
  const lng = manual ? override.lng : geo.lng;
  if (lat == null || lng == null) return null;
  return {
    id,
    name: override.name ?? p.displayName ?? displayName(p.name, p.description),
    category: `p${p.pearls}`,
    city: p.region,
    // In a province region the book writes a district or a neighbourhood ("Etiler"). Google always gives the district.
    district:
      override.district ??
      ((!DISTRICT_REGIONS.has(p.region) && districtFromGoogle(geo.found, p.region)) || districtOf(p.address)),
    section: SECTION.has(p.list) ? p.list : 'restoran',
    price: p.price,
    cuisine: p.cuisine,
    address: p.address,
    phone: p.phone,
    hours: p.hours,
    lat,
    lng,
    // A hand-set position can say it is only rough: { "lat": …, "lng": …, "precision": "district" }.
    precision: manual ? (override.precision ?? 'manual') : geo.precision,
    // The Google place id. The details window uses it to open the exact place in Google Maps.
    // An override of { "placeId": null } drops a place id that points to another business at the same address.
    ...(geo.placeId && override.placeId !== null ? { placeId: override.placeId ?? geo.placeId } : {}),
    page: p.page,
    isNew: override.isNew ?? Boolean(p.isNew),
  };
}
