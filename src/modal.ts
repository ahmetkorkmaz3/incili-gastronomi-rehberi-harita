import type { Restaurant } from './types';
import { categoryInfo } from './categories';
import { pearlRow } from './pins';
import { escapeHtml } from './escape';
import { describe, placeName, priceText } from './describe';
import { loadPhotos } from './photos';
import type { Photo } from './photos';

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
  const el = renderModal(r);
  openDialog(el, whenClosed);
  // The photos come later. Until then the band with the pearls holds the place.
  if (r.placeId) {
    loadPhotos(r.placeId, r.name).then((photos) => {
      if (current === el && photos.length) showPhotos(el, r, photos);
    });
  }
}

const arrow = (dir: 'prev' | 'next', label: string, path: string) =>
  `<button type="button" class="gallery__arrow gallery__arrow--${dir}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;

/** The photo credit that Google asks for: the author, with a link, and "Google Maps". */
export function creditHtml(p: Photo): string {
  const name = p.author ? escapeHtml(p.author.displayName) : '';
  const who = p.author?.uri
    ? `<a href="${escapeHtml(p.author.uri)}" target="_blank" rel="noopener noreferrer">${name}</a>`
    : name;
  return `${who ? `Fotoğraf: ${who} · ` : ''}Google Maps`;
}

/** Puts the photos in place of the pearl band: a gallery with arrows, a counter and the credit. */
export function showPhotos(el: HTMLElement, r: Restaurant, photos: Photo[]): void {
  const band = el.querySelector('.modal__band');
  if (!band) return;
  const many = photos.length > 1;
  const hero = document.createElement('div');
  hero.className = 'modal__hero';
  hero.innerHTML = `<div class="gallery" tabindex="-1">${photos
    .map((p, i) => `<img src="${escapeHtml(p.src)}" alt="${escapeHtml(r.name)}, görsel ${i + 1} / ${photos.length}" loading="${i === 0 ? 'eager' : 'lazy'}" referrerpolicy="strict-origin-when-cross-origin">`)
    .join('')}</div>
    <div class="modal__hero-pearls">${pearlRow(r.category, 'pearls pearls--big')}</div>
    ${many ? `${arrow('prev', 'Önceki görsel', 'M15 5l-7 7 7 7')}${arrow('next', 'Sonraki görsel', 'M9 5l7 7-7 7')}
    <p class="gallery__count" aria-live="polite"><span class="gallery__current">1</span> / ${photos.length}</p>` : ''}
    <p class="gallery__credit">${creditHtml(photos[0])}</p>`;
  band.replaceWith(hero);
  wireGallery(hero, photos);
}

/** Arrows, the "2 / 5" counter and the credit follow the scroll position of the gallery. */
function wireGallery(hero: HTMLElement, photos: Photo[]): void {
  const track = hero.querySelector('.gallery') as HTMLElement;
  const credit = hero.querySelector('.gallery__credit') as HTMLElement;
  const current = hero.querySelector('.gallery__current');
  const prev = hero.querySelector('.gallery__arrow--prev') as HTMLButtonElement | null;
  const next = hero.querySelector('.gallery__arrow--next') as HTMLButtonElement | null;
  let index = 0;
  const show = (i: number) => {
    const n = Math.max(0, Math.min(photos.length - 1, i));
    if (n !== index) credit.innerHTML = creditHtml(photos[n]);
    index = n;
    if (current) current.textContent = String(index + 1);
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === photos.length - 1;
  };
  const go = (i: number) => {
    show(i);
    track.scrollTo?.({ left: index * track.clientWidth, behavior: 'smooth' });
  };
  prev?.addEventListener('click', () => go(index - 1));
  next?.addEventListener('click', () => go(index + 1));
  track.addEventListener('scroll', () => {
    if (track.clientWidth) show(Math.round(track.scrollLeft / track.clientWidth));
  });
  hero.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(index - 1);
    if (e.key === 'ArrowRight') go(index + 1);
  });
  show(0);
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
