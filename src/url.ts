import type { Category } from './types';
import { CATEGORIES } from './categories';

/** The query keys. Turkish words, because people see them in the link. */
export const PARAM = { shared: 'harita', categories: 'kategori', restaurant: 'restoran' } as const;

/** Turns the visited restaurant ids into a short text for a link.
    The ids are our own restaurant numbers (data/ids.json): sorted, the first one in full, then only the gaps, all in base 36. */
export function encodeVisited(ids: Iterable<string>): string {
  const nums = [...new Set([...ids].filter((id) => /^\d+$/.test(id)).map(Number))].sort((a, b) => a - b);
  return nums.map((n, i) => (i === 0 ? n : n - nums[i - 1]).toString(36)).join('.');
}

/** Reads the text from encodeVisited. Bad parts are left out. */
export function decodeVisited(s: string): Set<string> {
  const out = new Set<string>();
  let n = 0;
  for (const part of s.split('.')) {
    if (!/^[0-9a-z]+$/.test(part)) continue;
    n += parseInt(part, 36);
    out.add(String(n));
  }
  return out;
}

export interface UrlState {
  /** The restaurants of a shared map, or null when the link has no shared map. */
  shared: Set<string> | null;
  /** The chosen categories. Empty means "all". */
  categories: Set<Category>;
  /** The id of the open restaurant, or null. */
  restaurant: string | null;
}

const KEYS = new Set<string>(CATEGORIES.map((c) => c.key));

export function readUrl(search: string): UrlState {
  const q = new URLSearchParams(search);
  const shared = q.get(PARAM.shared);
  const cats = (q.get(PARAM.categories) ?? '').split(',').filter((c) => KEYS.has(c)) as Category[];
  return {
    shared: shared === null ? null : decodeVisited(shared),
    // Every category chosen is the same as "all".
    categories: new Set(cats.length === CATEGORIES.length ? [] : cats),
    restaurant: q.get(PARAM.restaurant) || null,
  };
}

/** The query text for a state. Keys with no value stay out, so a plain visit has a plain link. */
export function writeUrl(state: UrlState): string {
  const q = new URLSearchParams();
  if (state.shared) q.set(PARAM.shared, encodeVisited(state.shared));
  if (state.categories.size) q.set(PARAM.categories, CATEGORIES.map((c) => c.key).filter((k) => state.categories.has(k)).join(','));
  if (state.restaurant) q.set(PARAM.restaurant, state.restaurant);
  const s = q.toString().replace(/%2C/g, ',');
  return s ? `?${s}` : '';
}

/** The full link to a map with these restaurants. */
export function sharedMapUrl(base: string, visited: Set<string>): string {
  return `${base}${writeUrl({ shared: visited, categories: new Set(), restaurant: null })}`;
}
