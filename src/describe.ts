import type { Restaurant } from './types';
import { categoryInfo } from './categories';

/** The region names in the data already have Turkish letters. The function stays for one place to change them. */
export const cityName = (city: string): string => city;

/** "Beyoğlu, İstanbul" or only "Fethiye" when the district has the name of the region. */
export function placeName(r: Pick<Restaurant, 'city' | 'district'>): string {
  const d = r.district.trim();
  return d && d.toLocaleLowerCase('tr') !== r.city.toLocaleLowerCase('tr') ? `${d}, ${r.city}` : r.city;
}

/** Locative case ("İzmir'de", "Ürgüp'te") with the apostrophe used for proper names. */
const LOCATIVE_EXCEPTIONS: Record<string, string> = { Kırklareli: "Kırklareli'nde" };

export function locative(name: string): string {
  if (LOCATIVE_EXCEPTIONS[name]) return LOCATIVE_EXCEPTIONS[name];
  const lower = name.toLocaleLowerCase('tr');
  const vowels = lower.match(/[aeıioöuü]/g) ?? ['e'];
  const back = 'aıou'.includes(vowels[vowels.length - 1]);
  const hard = 'fsthçşkp'.includes(lower[lower.length - 1]);
  return `${name}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
}

/** Proper names stay upper case in the middle of a sentence. */
const PROPER = /^(Türk|Akdeniz|Ege|Anadolu|Osmanlı|İtalyan|Japon|Çin|Rus|Fransız|Yunan|Meksika|Peru|Tayland|Hint|Kore|Uzakdoğu|Asya|Avrupa|Kafkas|Antakya|Adana|Gaziantep|Urfa|Karadeniz|İstanbul|Avusturya|Arap|Lübnan|İspanyol|Amerikan|Vietnam|Gürcü|Balkan|Girit|Hatay|Kıbrıs)/;

function cuisineInSentence(c: string): string {
  return c
    .split(/(\s+|\/)/)
    .map((w) => (PROPER.test(w) ? w : w.toLocaleLowerCase('tr')))
    .join('');
}

const PRICE: Record<string, string> = {
  '₺': 'uygun (kişi başı 1.500–3.000 TL)',
  '₺₺': 'orta (kişi başı 3.000–6.000 TL)',
  '₺₺₺': 'yüksek (kişi başı 6.000–12.000 TL)',
  '₺₺₺₺': 'çok yüksek (kişi başı 12.000 TL üstü)',
};

/** What the price signs mean, from the price ranges in the book. */
export const priceText = (price: string): string => PRICE[price] ?? '';

/** A short text about a restaurant, written only from the data we have. */
export function describe(r: Restaurant): string {
  const cat = categoryInfo(r.category);
  const cuisine = r.cuisine ? cuisineInSentence(r.cuisine) : '';
  const parts = [
    cuisine ? `${locative(r.city)} ${cuisine} sunan bir restoran.` : `${locative(r.city)} bir restoran.`,
    `Rehberde ${cat.pearls} inci aldı: ${cat.meaning.toLocaleLowerCase('tr').replace(/\.$/, '')}.`,
  ];
  if (PRICE[r.price]) parts.push(`Fiyat düzeyi ${PRICE[r.price]}.`);
  if (r.isNew) parts.push('2026’da açıldı.');
  return parts.join(' ');
}
