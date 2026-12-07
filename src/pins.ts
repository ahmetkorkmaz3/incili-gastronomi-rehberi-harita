import type { Category, Restaurant } from './types';
import { categoryInfo } from './categories';
import { escapeHtml } from './escape';

export interface PinSize {
  width: number;
  height: number;
  /** The point of the icon that sits on the restaurant: the tip at the bottom. */
  anchor: [number, number];
}

/** The pointer below the tile, in px. */
const POINTER = 8;

/** Size of the pin for each rating. More pearls get a bigger pin. */
export function pinSize(c: Category): PinSize {
  const side = { p5: 46, p4: 40, p3: 34, p2: 30, p1: 28 }[c];
  return { width: side, height: side + POINTER, anchor: [side / 2, side + POINTER] };
}

/** A row of pearls, for the cards and the details. */
export function pearlRow(c: Category, cls = 'pearls'): string {
  const n = categoryInfo(c).pearls;
  return `<span class="${cls}" role="img" aria-label="${n} inci">${'<span class="pearl"></span>'.repeat(n)}</span>`;
}

/** HTML for one map pin: a tile with very soft corners in the rating colour, on a pointer.
    The tile shows the number of pearls next to a small pearl. */
export function pinHtml(r: Restaurant, visited = false): string {
  const name = escapeHtml(r.name);
  const n = categoryInfo(r.category).pearls;
  const cls = `pin pin--photo pin--${r.category}${visited ? ' pin--visited' : ''}`;
  const check = visited
    ? '<span class="pin__check" aria-label="Gittim"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>'
    : '';
  return `<div class="${cls}" title="${name}"><span class="pin__photo"><span class="pin__num">${n}</span><span class="pearl pin__pearl"></span></span>${check}</div>`;
}
