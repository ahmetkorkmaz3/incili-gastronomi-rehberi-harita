import { vi, describe, it, expect, afterEach } from 'vitest';
import { renderModal, openModal, closeModal, isModalOpen, mapsUrl, telUrl, showPhotos, creditHtml } from '../src/modal';
import { restaurant } from './fixtures';

afterEach(() => closeModal());

describe('renderModal', () => {
  it('shows name, pearls, place, cuisine, address, phone, hours and price', () => {
    const el = renderModal(restaurant());
    const text = el.textContent!;
    expect(text).toContain('Ada Restaurant');
    expect(text).toContain('4 İnci');
    expect(el.querySelectorAll('.modal__band .pearl')).toHaveLength(4);
    expect(text).toContain('Fethiye · Akdeniz Mutfağı');
    expect(text).toContain('Karagözler Mah.');
    expect(text).toContain('Her gün: 12:00-24:00');
    expect(text).toContain('6.000–12.000');
    expect(text).toContain('sayfa 186');
  });

  it('calls the phone number with a tel: link', () => {
    const a = renderModal(restaurant()).querySelector('a[href^="tel:"]')!;
    expect(a.getAttribute('href')).toBe('tel:02526120000');
    expect(telUrl('+90 (532) 111 22 33')).toBe('tel:+905321112233');
  });

  it('leaves out the rows with no value', () => {
    const text = renderModal(restaurant({ phone: '', hours: [], price: '' })).textContent!;
    expect(text).not.toContain('Rezervasyon');
    expect(text).not.toContain('Saatler');
    expect(text).not.toContain('Fiyat');
  });

  it('says when the map position is only the district', () => {
    expect(renderModal(restaurant({ precision: 'district' })).textContent).toContain('yaklaşık');
    expect(renderModal(restaurant({ precision: 'poi' })).textContent).not.toContain('yaklaşık');
  });

  it('shows the new label only for new places', () => {
    expect(renderModal(restaurant({ isNew: true })).textContent).toContain('Yeni');
    expect(renderModal(restaurant({ isNew: false })).textContent).not.toContain('Yeni');
  });

  it('links to Google Maps in a new tab', () => {
    const a = [...renderModal(restaurant()).querySelectorAll('a')].find((x) => x.textContent!.includes('Google Haritalar'))!;
    expect(a.getAttribute('href')).toBe(mapsUrl(restaurant()));
    expect(a.getAttribute('href')).toContain('query=Ada%20Restaurant');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
  });

  it('opens the exact Google place when there is a place id', () => {
    expect(mapsUrl(restaurant({ placeId: 'ChIJabc' }))).toContain('&query_place_id=ChIJabc');
    expect(mapsUrl(restaurant())).not.toContain('query_place_id');
  });

  it('escapes the restaurant name', () => {
    const el = renderModal(restaurant({ name: '<img src=x onerror=alert(1)>' }));
    expect(el.querySelector('img[src="x"]')).toBeNull();
  });
});

describe('showPhotos', () => {
  const photos = [
    { src: 'https://img/1', width: 4, height: 3, author: { displayName: 'Ali', uri: 'https://maps.google.com/ali' } },
    { src: 'https://img/2', width: 4, height: 3, author: { displayName: '<b>Ayşe</b>' } },
  ];

  it('puts a gallery with the credit in place of the band', () => {
    const el = renderModal(restaurant());
    showPhotos(el, restaurant(), photos);
    expect(el.querySelector('.modal__band')).toBeNull();
    expect(el.querySelectorAll('.gallery img')).toHaveLength(2);
    expect(el.querySelector('.gallery__credit')!.textContent).toBe('Fotoğraf: Ali · Google Maps');
    expect(el.querySelector('.gallery__credit a')!.getAttribute('href')).toBe('https://maps.google.com/ali');
    expect(el.querySelector('.modal__hero-pearls .pearl')).not.toBeNull();
  });

  it('moves the counter and the credit with the arrows', () => {
    const el = renderModal(restaurant());
    showPhotos(el, restaurant(), photos);
    (el.querySelector('[aria-label="Sonraki görsel"]') as HTMLButtonElement).click();
    expect(el.querySelector('.gallery__current')!.textContent).toBe('2');
    expect(el.querySelector('.gallery__credit')!.innerHTML).toContain('&lt;b&gt;Ayşe');
  });

  it('shows no arrows for one photo', () => {
    const el = renderModal(restaurant());
    showPhotos(el, restaurant(), photos.slice(0, 1));
    expect(el.querySelector('.gallery__arrow')).toBeNull();
  });

  it('writes only "Google Maps" when there is no author', () => {
    expect(creditHtml({ src: '', width: 1, height: 1, author: null })).toBe('Google Maps');
  });
});

describe('openModal and closeModal', () => {
  const isOpen = () => document.querySelector('.modal') !== null && document.body.classList.contains('modal-open');

  it('locks the page and focuses the close button', () => {
    openModal(restaurant());
    expect(isOpen()).toBe(true);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Kapat');
  });

  it('closes on Escape', () => {
    openModal(restaurant());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isOpen()).toBe(false);
    expect(document.querySelector('.modal')).toBeNull();
  });

  it('closes on a click outside the card', () => {
    openModal(restaurant());
    (document.querySelector('.modal') as HTMLElement).click();
    expect(isOpen()).toBe(false);
  });

  it('stays open on a click inside the card', () => {
    openModal(restaurant());
    (document.querySelector('.modal__card') as HTMLElement).click();
    expect(isOpen()).toBe(true);
  });

  it('closes with the close button', () => {
    openModal(restaurant());
    (document.querySelector('[aria-label="Kapat"]') as HTMLElement).click();
    expect(isOpen()).toBe(false);
  });

  it('runs the close callback once, but not when a new modal takes its place', () => {
    const first = vi.fn();
    const second = vi.fn();
    openModal(restaurant(), first);
    openModal(restaurant({ id: '2', name: 'B' }), second);
    expect(first).not.toHaveBeenCalled();
    closeModal();
    closeModal();
    expect(second).toHaveBeenCalledTimes(1);
    expect(isModalOpen()).toBe(false);
  });

  it('keeps one modal when opened twice', () => {
    openModal(restaurant());
    openModal(restaurant({ id: '2', name: 'B' }));
    expect(document.querySelectorAll('.modal')).toHaveLength(1);
    expect(document.querySelector('.modal')!.textContent).toContain('B');
  });
});
