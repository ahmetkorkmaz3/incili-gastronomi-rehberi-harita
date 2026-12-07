import { CATEGORIES, STAR_CRITERIA } from './categories';
import type { Counts } from './filters';
import { ICONS } from './filters';
import { dialogShell, openDialog } from './modal';

/** The guide to the pearl ratings: what each one means and how many restaurants have it. */
export function renderLegend(counts: Counts): HTMLElement {
  const rows = CATEGORIES.map(
    (c) => `
      <li class="legend__row legend__row--${c.key}" style="--c:${c.color}">
        <span class="legend__icon" aria-hidden="true">${ICONS[c.key]}</span>
        <div>
          <h3 class="legend__name">${c.label} <span class="legend__count">${counts[c.key]} restoran</span></h3>
          <p class="legend__meaning">${c.meaning}</p>
          <p class="legend__detail">${c.detail}</p>
        </div>
      </li>`,
  ).join('');
  return dialogShell(
    'modal__card--legend',
    'legend-title',
    `<div class="modal__body legend">
        <p class="legend__eyebrow">İncili Gastronomi Rehberi</p>
        <h2 class="modal__title" id="legend-title">İnciler ne anlama geliyor?</h2>
        <ul class="legend__list">${rows}</ul>
        <p class="legend__note">${STAR_CRITERIA}</p>
      </div>`,
  );
}

/** Puts the "what do the pearls mean?" button in place. */
export function mountLegendButton(el: HTMLElement, counts: Counts): void {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'legend-button';
  b.innerHTML = '<span class="legend-button__i" aria-hidden="true">i</span><span>İnciler ne anlama geliyor?</span>';
  b.addEventListener('click', () => openDialog(renderLegend(counts)));
  el.append(b);
}
