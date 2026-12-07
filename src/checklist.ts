/* "Gittiklerim": a quick checklist to mark the restaurants the user went to, without the map.
   Restaurants are in groups by region, and big regions by district. One tap on a row marks it. */
import type { Restaurant } from './types';
import { categoryInfo } from './categories';
import { escapeHtml } from './escape';
import { matches } from './search';
import { CHECK } from './list';

export interface Group {
  /** A stable key, for the open or closed state. */
  key: string;
  /** "İstanbul · Beyoğlu" or only "İzmir". */
  title: string;
  items: Restaurant[];
}

/** A region with more restaurants than this is split into districts. */
export const SPLIT_FROM = 30;
/** A district with fewer restaurants than this goes into the "other districts" group of its region. */
export const MIN_DISTRICT = 3;

/** Puts the items in groups by a key, in the order the keys first come. */
function groupBy<T>(items: T[], keyOf: (x: T) => string): { title: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const x of items) {
    const k = keyOf(x);
    const list = map.get(k);
    if (list) list.push(x);
    else map.set(k, [x]);
  }
  return [...map].map(([title, list]) => ({ title, items: list }));
}

const byPearlsThenName = (a: Restaurant, b: Restaurant) =>
  categoryInfo(b.category).pearls - categoryInfo(a.category).pearls || a.name.localeCompare(b.name, 'tr');

const byCountThenName = <T extends { title: string; items: unknown[] }>(a: T, b: T) =>
  b.items.length - a.items.length || a.title.localeCompare(b.title, 'tr');

/**
 * The groups of the checklist. Regions with the most restaurants come first.
 * A big region gets one group for each district, most restaurants first, and one group for its small districts at the end.
 * Inside a group: most pearls first, then by name.
 */
export function groupForChecklist(data: Restaurant[]): Group[] {
  const regions = groupBy(data, (r) => r.city);
  const out: Group[] = [];
  for (const region of regions.sort(byCountThenName)) {
    if (region.items.length <= SPLIT_FROM) {
      out.push({ key: region.title, title: region.title, items: [...region.items].sort(byPearlsThenName) });
      continue;
    }
    const districts = groupBy(region.items, (r) => r.district || '');
    const big = districts.filter((d) => d.title && d.items.length >= MIN_DISTRICT).sort(byCountThenName);
    const rest = districts.filter((d) => !big.includes(d)).flatMap((d) => d.items);
    for (const d of big) out.push({ key: `${region.title}/${d.title}`, title: `${region.title} · ${d.title}`, items: [...d.items].sort(byPearlsThenName) });
    if (rest.length) out.push({ key: `${region.title}/*`, title: `${region.title} · Diğer semtler`, items: rest.sort(byPearlsThenName) });
  }
  return out;
}

export interface ChecklistEvents {
  onToggle(r: Restaurant): void;
  /** The share button, under the progress bar. */
  onShare(): void;
}

export interface ChecklistApi {
  /** Draws the marks again after a change somewhere else, such as on the map. */
  refresh(): void;
  /** Puts the focus in the search box. */
  focus(): void;
}

/** The text of the counter, such as "2 / 49". */
const tally = (items: Restaurant[], visited: Set<string>) => `${items.filter((r) => visited.has(r.id)).length} / ${items.length}`;

/** Builds the checklist in `el`. `visited` is the live set of marks: the checklist reads it, the caller changes it. */
export function createChecklist(el: HTMLElement, data: Restaurant[], visited: Set<string>, events: ChecklistEvents): ChecklistApi {
  const groups = groupForChecklist(data);
  /** The groups the user opened. All are closed at the start: the counters already show where the marks are. */
  const open = new Set<string>();
  let query = '';

  el.innerHTML = `
    <div class="checklist__top">
      <div class="checklist__progress">
        <p class="checklist__count"><strong class="checklist__done">0</strong> / ${data.length} restorana gittin</p>
        <span class="checklist__track" aria-hidden="true"><span class="checklist__fill"></span></span>
        <button type="button" class="checklist__share">Haritanı paylaş</button>
      </div>
      <label class="search checklist__search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
        <span class="visually-hidden">Gittiklerim içinde ara</span>
        <input type="search" placeholder="Restoran, semt, mutfak ara" autocomplete="off" enterkeyhint="search" />
      </label>
    </div>
    <div class="checklist__groups"></div>`;
  const groupsEl = el.querySelector('.checklist__groups') as HTMLElement;
  const input = el.querySelector('input') as HTMLInputElement;
  el.querySelector('.checklist__share')!.addEventListener('click', () => events.onShare());

  const progress = () => {
    const n = data.filter((r) => visited.has(r.id)).length;
    el.querySelector('.checklist__done')!.textContent = String(n);
    (el.querySelector('.checklist__fill') as HTMLElement).style.width = `${n ? Math.max(1, (n / data.length) * 100) : 0}%`;
    (el.querySelector('.checklist__share') as HTMLElement).hidden = n === 0;
  };

  const rowHtml = (r: Restaurant) => {
    const on = visited.has(r.id);
    const cat = categoryInfo(r.category);
    return `<button type="button" class="check-row${on ? ' is-on' : ''}" data-id="${escapeHtml(r.id)}" aria-pressed="${on}">
        <span class="check-row__box">${CHECK}</span>
        <span class="check-row__text">
          <span class="check-row__name">${escapeHtml(r.name)}</span>
          <span class="check-row__meta">${escapeHtml([r.cuisine, r.price].filter(Boolean).join(' · '))}</span>
        </span>
        <span class="check-row__pearls" style="--c:${cat.color}" aria-label="${cat.label}">${cat.pearls}</span>
      </button>`;
  };

  const draw = () => {
    const searching = query.length > 0;
    const html = groups
      .map((g) => {
        const items = searching ? g.items.filter((r) => matches(r, query)) : g.items;
        if (items.length === 0) return '';
        // While the user searches, every group with a match is open.
        const isOpen = searching || open.has(g.key);
        return `<section class="check-group${isOpen ? ' is-open' : ''}" data-key="${escapeHtml(g.key)}">
            <button type="button" class="check-group__head" aria-expanded="${isOpen}">
              <svg class="check-group__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
              <span class="check-group__title">${escapeHtml(g.title)}</span>
              <span class="check-group__tally">${tally(g.items, visited)}</span>
            </button>
            ${isOpen ? `<div class="check-group__rows">${items.map(rowHtml).join('')}</div>` : ''}
          </section>`;
      })
      .join('');
    groupsEl.innerHTML = html || `<p class="list__empty">“${escapeHtml(query)}” için sonuç yok. Başka bir ad, semt ya da mutfak deneyin.</p>`;
    progress();
  };

  groupsEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const head = target.closest('.check-group__head');
    if (head) {
      const key = (head.parentElement as HTMLElement).dataset.key!;
      if (open.has(key)) open.delete(key);
      else open.add(key);
      draw();
      return;
    }
    const row = target.closest<HTMLElement>('.check-row');
    const r = row && data.find((x) => x.id === row.dataset.id);
    if (r) events.onToggle(r);
  });

  input.addEventListener('input', () => {
    query = input.value.trim();
    draw();
  });

  draw();
  return {
    // Only the rows, the counters and the progress change: the scroll position and the open groups stay.
    refresh() {
      groupsEl.querySelectorAll<HTMLElement>('.check-row').forEach((row) => {
        const on = visited.has(row.dataset.id!);
        row.classList.toggle('is-on', on);
        row.setAttribute('aria-pressed', String(on));
      });
      groupsEl.querySelectorAll<HTMLElement>('.check-group').forEach((sec) => {
        const g = groups.find((x) => x.key === sec.dataset.key);
        if (g) sec.querySelector('.check-group__tally')!.textContent = tally(g.items, visited);
      });
      progress();
    },
    focus() {
      input.focus();
    },
  };
}
