import type { Restaurant } from './types';
import { categoryInfo } from './categories';
import { pearlRow } from './pins';
import { escapeHtml } from './escape';
import { describe, placeName, priceText } from './describe';

let current: HTMLElement | null = null;
let lastFocus: HTMLElement | null = null;
let onClose: (() => void) | null = null;

const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') closeModal();
};

/** A Google Maps link for the restaurant. With a place id it opens that exact place. It opens the app on a phone. */
export function mapsUrl(r: Restaurant): string {
  const q = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.address}, ${r.city}`)}`;
  return r.placeId ? `${q}&query_place_id=${encodeURIComponent(r.placeId)}` : q;
}

/** A tel: link. Only the digits and a leading plus stay. */
export const telUrl = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

const row = (label: string, value: string) =>
  `<div class="info__row"><dt>${label}</dt><dd>${value}</dd></div>`;

/** The modal element for one restaurant: rating, name, place, address, phone, hours and price. */
export function renderModal(r: Restaurant): HTMLElement {
  const cat = categoryInfo(r.category);
  const rows = [
    r.address ? row('Adres', escapeHtml(r.address)) : '',
    r.phone ? row('Rezervasyon', `<a href="${escapeHtml(telUrl(r.phone))}">${escapeHtml(r.phone)}</a>`) : '',
    r.hours.length ? row('Saatler', r.hours.map(escapeHtml).join('<br>')) : '',
    r.price ? row('Fiyat', `${escapeHtml(r.price)} <span class="info__soft">${escapeHtml(priceText(r.price))}</span>`) : '',
  ].join('');
  const rough = r.precision === 'district'
    ? '<p class="modal__note">Haritadaki yer yaklaşık: yalnızca semt biliniyor. Adresi esas alın.</p>'
    : '';

  return dialogShell(
    `modal__card--${r.category}`,
    'modal-title',
    `<div class="modal__band">${pearlRow(r.category, 'pearls pearls--big')}</div>
      <div class="modal__body">
        <div class="modal__tags">
          <span class="tag tag--${r.category}" style="--c:${cat.color}">${cat.label}</span>
          ${r.isNew ? '<span class="tag tag--new">Yeni açıldı</span>' : ''}
        </div>
        <h2 class="modal__title" id="modal-title">${escapeHtml(r.name)}</h2>
        <p class="modal__city">${escapeHtml(placeName(r))}${r.cuisine ? ` · ${escapeHtml(r.cuisine)}` : ''}</p>
        <p class="modal__about">${escapeHtml(describe(r))}</p>
        <dl class="info">${rows}</dl>
        ${rough}
        <a class="modal__link" href="${escapeHtml(mapsUrl(r))}" target="_blank" rel="noopener noreferrer"><span>Google Haritalar'da aç</span><span class="modal__arrow" aria-hidden="true">→</span></a>
        <p class="modal__source">İncili Gastronomi Rehberi 2027, sayfa ${r.page}</p>
      </div>`,
  );
}

/** A dialog with a backdrop and a close button. A click on the backdrop closes it. */
export function dialogShell(cardClass: string, labelledBy: string, inner: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'modal';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', labelledBy);
  el.innerHTML = `
    <article class="modal__card ${cardClass}">
      <button type="button" class="modal__close" aria-label="Kapat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      ${inner}
    </article>`;
  el.addEventListener('click', (e) => {
    if (e.target === el) closeModal();
  });
  el.querySelector('.modal__close')!.addEventListener('click', closeModal);
  return el;
}

export function openModal(r: Restaurant, whenClosed?: () => void): void {
  openDialog(renderModal(r), whenClosed);
}

/** True while a dialog is open. */
export const isModalOpen = (): boolean => current !== null;

/** Shows a dialog from dialogShell. Only one dialog is open at a time.
    whenClosed runs when this dialog closes, but not when a new dialog takes its place. */
export function openDialog(el: HTMLElement, whenClosed?: () => void): void {
  if (current) {
    onClose = null;
    closeModal();
  }
  onClose = whenClosed ?? null;
  lastFocus = document.activeElement as HTMLElement | null;
  current = el;
  document.body.append(current);
  document.body.classList.add('modal-open');
  document.addEventListener('keydown', onKey);
  (current.querySelector('.modal__close') as HTMLElement).focus();
}

export function closeModal(): void {
  if (!current) return;
  current.remove();
  current = null;
  document.body.classList.remove('modal-open');
  document.removeEventListener('keydown', onKey);
  lastFocus?.focus?.();
  lastFocus = null;
  const done = onClose;
  onClose = null;
  done?.();
}
