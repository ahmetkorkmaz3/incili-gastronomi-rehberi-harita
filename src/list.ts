import type { Category, Restaurant } from './types';
import { CATEGORIES, categoryInfo } from './categories';
import { placeName } from './describe';
import { escapeHtml } from './escape';
import { distanceKm } from './nearest';
import { pearlRow } from './pins';

/** Anything that can say if a point is inside it, such as Leaflet's LatLngBounds. */
export interface Box {
  contains(point: [number, number]): boolean;
}

const rank = (c: Category): number => CATEGORIES.findIndex((x) => x.key === c);

export interface Sorted {
  /** All the restaurants in the active categories. */
  items: Restaurant[];
  /** The first `inView` items are inside the map view. */
  inView: number;
}

/** All the restaurants in the active categories, in map order.
    First the restaurants inside the box: highest distinction first, then the closest to the map centre.
    Then the restaurants outside the box: the closest to the map centre first. */
export function sortForView(data: Restaurant[], active: Set<Category>, box: Box, center: [number, number]): Sorted {
  const rows = data
    .filter((r) => active.has(r.category))
    .map((r) => ({ r, inside: box.contains([r.lat, r.lng]), km: distanceKm(center[0], center[1], r.lat, r.lng) }));
  const inside = rows.filter((x) => x.inside).sort((a, b) => rank(a.r.category) - rank(b.r.category) || a.km - b.km);
  const outside = rows.filter((x) => !x.inside).sort((a, b) => a.km - b.km);
  return { items: [...inside, ...outside].map((x) => x.r), inView: inside.length };
}

export interface ListEvents {
  /** A click on a card: the map zooms to the restaurant. */
  onSelect(r: Restaurant): void;
  /** A click on the selected card: the restaurant details open. */
  onOpen(r: Restaurant): void;
  /** A restaurant when the pointer or the focus is on its card, null when it leaves. */
  onHover(r: Restaurant | null): void;
  /** A click on the "Gittim" button of a card. */
  onToggleVisited(r: Restaurant): void;
}

export interface ListState {
  /** The card the map zoomed to. A click on it opens the details. */
  selectedId?: string | null;
  /** A heading comes before the item at this index: the restaurants from there are not on the map now. */
  outsideFrom?: number;
  /** The restaurants the user went to. */
  visited?: Set<string>;
  /** The text when there is no item. */
  empty?: string;
  /** The page of a restaurant. With it, a card is a link to that page, so bots can follow it. */
  href?: (r: Restaurant) => string;
}

/** A click that the browser handles itself: a new tab, a new window or a download. */
const isOwnClick = (e: MouseEvent): boolean => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

export const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/** The inside of one card. The static list in index.html uses it too (seo.ts). */
export function cardHtml(r: Restaurant, selected: boolean): string {
  const cat = categoryInfo(r.category);
  const meta = [placeName(r), r.price, r.cuisine].filter(Boolean).map(escapeHtml).join(' · ');
  return `
    <span class="card__media" aria-hidden="true"><span class="card__num">${cat.pearls}</span><span class="pearl card__pearl"></span>${r.isNew ? '<span class="card__new">Yeni</span>' : ''}</span>
    <span class="card__body">
      <span class="card__tag" style="--c:${cat.color}">${pearlRow(r.category)}<span class="visually-hidden">${cat.label}</span></span>
      <span class="card__name">${escapeHtml(r.name)}</span>
      <span class="card__meta">${meta}</span>
      ${selected ? '<span class="card__open">Detayları gör <span aria-hidden="true">→</span></span>' : ''}
    </span>`;
}

/** The "Gittim" button. It shows a check when the user went to the restaurant. */
export function visitButton(r: Restaurant, on: boolean, onToggle: (r: Restaurant) => void, cls = 'visit'): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `${cls}${on ? ' is-on' : ''}`;
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', `${r.name}: gittim`);
  b.innerHTML = `${CHECK}<span>${on ? 'Gittim' : 'Gittim mi?'}</span>`;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onToggle(r);
  });
  return b;
}

/** Draws one card for each restaurant. A click selects the restaurant.
    A click on the selected card opens its details. */
export function renderList(el: HTMLElement, items: Restaurant[], events: ListEvents, state: ListState = {}): void {
  const { selectedId = null, outsideFrom = items.length, visited = new Set<string>() } = state;
  if (items.length === 0) {
    const p = document.createElement('p');
    p.className = 'list__empty';
    p.textContent = state.empty ?? 'Restoran yok. Aşağıdan bir kategori seçin.';
    el.replaceChildren(p);
    return;
  }
  const nodes: HTMLElement[] = items.map((r) => {
    const selected = r.id === selectedId;
    const went = visited.has(r.id);
    const card = document.createElement('div');
    card.className = `card card--${r.category}${selected ? ' is-selected' : ''}${went ? ' is-visited' : ''}`;
    card.dataset.id = r.id;
    // A link when the restaurant has a page. The app keeps the click and the page stays for bots and new tabs.
    const hit = state.href ? document.createElement('a') : document.createElement('button');
    if (hit instanceof HTMLAnchorElement) {
      hit.href = state.href!(r);
      hit.title = `${r.name}, ${r.city}`;
    } else hit.type = 'button';
    hit.className = 'card__hit';
    if (selected) hit.setAttribute('aria-current', 'true');
    hit.innerHTML = cardHtml(r, selected);
    hit.addEventListener('click', (e) => {
      if (hit instanceof HTMLAnchorElement) {
        if (isOwnClick(e as MouseEvent)) return;
        e.preventDefault();
      }
      if (selected) events.onOpen(r);
      else events.onSelect(r);
    });
    hit.addEventListener('focus', () => events.onHover(r));
    hit.addEventListener('blur', () => events.onHover(null));
    card.addEventListener('mouseenter', () => events.onHover(r));
    card.addEventListener('mouseleave', () => events.onHover(null));
    card.append(hit, visitButton(r, went, events.onToggleVisited, 'visit card__visit'));
    return card;
  });
  if (outsideFrom < items.length) {
    const head = document.createElement('p');
    head.className = 'list__head';
    head.textContent = outsideFrom === 0 ? 'Bu alanda restoran yok. En yakın restoranlar:' : 'Haritanın dışında, en yakından uzağa';
    nodes.splice(outsideFrom, 0, head);
  }
  el.replaceChildren(...nodes);
}
