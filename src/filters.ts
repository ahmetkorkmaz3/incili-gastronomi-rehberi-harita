import type { Category, Restaurant } from './types';
import { CATEGORIES } from './categories';

export type Counts = Record<Category, number>;

export function countByCategory(data: Restaurant[]): Counts {
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.key, 0])) as Counts;
  for (const r of data) counts[r.category] += 1;
  return counts;
}

export function toggle(active: Set<Category>, c: Category): Set<Category> {
  const next = new Set(active);
  if (next.has(c)) next.delete(c);
  else next.add(c);
  return next;
}

/** The chip and legend icon: the number of pearls on a pearl. */
export const ICONS: Record<Category, string> = { p5: '5', p4: '4', p3: '3', p2: '2', p1: '1' };

/** All the categories. The map and the list show these when the user picks none. */
export const ALL = (): Set<Category> => new Set(CATEGORIES.map((c) => c.key));

/** The user taps a category. An empty selection means "all".
    From "all", a tap shows only that category. More taps add or take away categories.
    When the selection becomes empty or holds every category, it goes back to "all". */
export function pick(selected: Set<Category>, c: Category): Set<Category> {
  const next = toggle(selected, c);
  return next.size === CATEGORIES.length ? new Set() : next;
}

/** Draws the "Tümü" chip and one chip for each category. At the start "Tümü" is on, or the initial categories.
    onChange gets the categories to show (never an empty set) and the chosen categories (empty for "all"). */
export function renderFilters(
  el: HTMLElement,
  counts: Counts,
  onChange: (active: Set<Category>, selected: Set<Category>) => void,
  initial: Set<Category> = new Set(),
): void {
  let selected = new Set(initial);
  const total = CATEGORIES.reduce((n, c) => n + counts[c.key], 0);

  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'chip chip--all';
  all.innerHTML = `<span class="chip__text"><span class="chip__label">Tümü</span><span class="chip__short" aria-hidden="true">Tümü</span></span><span class="chip__count">${total}</span>`;

  const chips = CATEGORIES.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip chip--${c.key}`;
    b.dataset.key = c.key;
    b.innerHTML = `<span class="chip__icon" aria-hidden="true">${ICONS[c.key]}</span><span class="chip__text"><span class="chip__label"><span class="visually-hidden">${c.pearls} </span>İnci</span></span><span class="chip__count">${counts[c.key]}</span>`;
    return b;
  });

  const draw = () => {
    all.setAttribute('aria-pressed', String(selected.size === 0));
    chips.forEach((b) => b.setAttribute('aria-pressed', String(selected.has(b.dataset.key as Category))));
    el.classList.toggle('is-filtered', selected.size > 0);
  };
  const change = (next: Set<Category>) => {
    selected = next;
    draw();
    onChange(selected.size ? new Set(selected) : ALL(), new Set(selected));
  };

  all.addEventListener('click', () => change(new Set()));
  chips.forEach((b) => b.addEventListener('click', () => change(pick(selected, b.dataset.key as Category))));
  el.replaceChildren(all, ...chips);
  draw();
}
