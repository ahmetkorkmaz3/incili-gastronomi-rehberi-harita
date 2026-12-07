// Pure helpers for scripts/geocode-google.mjs.

const FOOD = new Set(['restaurant', 'food', 'cafe', 'bar', 'bakery', 'meal_takeaway', 'meal_delivery', 'night_club', 'winery']);

/** How exact a Google place is, in the words of data/geocode.json. */
export function precisionOf(types) {
  if (types.some((t) => FOOD.has(t) || t.endsWith('_restaurant'))) return 'poi';
  if (types.some((t) => ['street_address', 'premise', 'subpremise', 'establishment', 'point_of_interest', 'lodging'].includes(t))) return 'address';
  if (types.includes('route')) return 'street';
  return 'district';
}

const fold = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

/** True when the address is in the province. Google writes it near the end: "…, 34430 Beyoğlu/İstanbul, Türkiye". */
export function sameProvince(address, province) {
  return fold(address).includes(fold(province));
}
