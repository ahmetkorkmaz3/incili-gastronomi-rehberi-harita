import type { Restaurant } from './types';
import { cityName } from './describe';
import { categoryInfo } from './categories';

/** Lower case, without the marks on Turkish letters, so "sis" finds "Şişçi" and "istanbul" finds "İstanbul". */
export function normalize(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when every word of the query is in the name, the region, the district, the cuisine or the rating of the restaurant. */
export function matches(r: Restaurant, query: string): boolean {
  const words = normalize(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const text = normalize([r.name, cityName(r.city), r.district, r.cuisine, categoryInfo(r.category).label].join(' '));
  return words.every((w) => text.includes(w));
}
