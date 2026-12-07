import { describe, it, expect, vi } from 'vitest';
import { renderList, sortForView } from '../src/list';
import { restaurant } from './fixtures';

const ev = (over = {}) => ({ onSelect: vi.fn(), onOpen: vi.fn(), onHover: vi.fn(), onToggleVisited: vi.fn(), ...over });

// A box around İzmir. The test does not need Leaflet for it.
const box = { contains: ([lat, lng]: [number, number]) => lat > 38 && lat < 39 && lng > 26.5 && lng < 27.5 };
const center: [number, number] = [38.42, 27.14];

describe('sortForView', () => {
  const data = [
    restaurant({ id: 'rec-near', category: 'p1', lat: 38.42, lng: 27.14 }),
    restaurant({ id: 'rec-far', category: 'p1', lat: 38.9, lng: 26.8 }),
    restaurant({ id: 'star', category: 'p4', lat: 38.9, lng: 26.8 }),
    restaurant({ id: 'p3', category: 'p3', lat: 38.5, lng: 27.0 }),
    restaurant({ id: 'istanbul', category: 'p5', lat: 41.0, lng: 29.0 }),
    restaurant({ id: 'antalya', category: 'p1', lat: 36.9, lng: 30.7 }),
  ];
  const all = new Set(['p5', 'p4', 'p3', 'p2', 'p1'] as const);

  it('puts the restaurants in the box first, then all the others by distance', () => {
    const { items, inView } = sortForView(data, all, box, center);
    expect(items.map((r) => r.id)).toEqual(['star', 'p3', 'rec-near', 'rec-far', 'istanbul', 'antalya']);
    expect(inView).toBe(4);
  });

  it('leaves out the categories that are off', () => {
    const { items, inView } = sortForView(data, new Set(['p3', 'p5'] as const), box, center);
    expect(items.map((r) => r.id)).toEqual(['p3', 'istanbul']);
    expect(inView).toBe(1);
  });
});

describe('renderList', () => {
  it('draws one card for each restaurant, with pearls, name and place', () => {
    const el = document.createElement('div');
    renderList(el, [restaurant(), restaurant({ id: '2', name: 'B', category: 'p2', city: 'İstanbul', district: 'Beyoğlu' })], ev());
    const cards = el.querySelectorAll('.card');
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelectorAll('.card__tag .pearl')).toHaveLength(4);
    expect(cards[0].textContent).toContain('Ada Restaurant');
    expect(cards[0].textContent).toContain('Fethiye');
    expect(cards[1].querySelector('.card__num')!.textContent).toBe('2');
    expect(cards[1].textContent).toContain('Beyoğlu, İstanbul');
  });

  it('selects the restaurant on a click and tells the map on hover', () => {
    const el = document.createElement('div');
    const onSelect = vi.fn();
    const onHover = vi.fn();
    const r = restaurant();
    renderList(el, [r], ev({ onSelect, onHover }));
    const card = el.querySelector('.card') as HTMLElement;
    card.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onHover).toHaveBeenCalledWith(r);
    card.dispatchEvent(new MouseEvent('mouseleave'));
    expect(onHover).toHaveBeenLastCalledWith(null);
    (card.querySelector('.card__hit') as HTMLElement).click();
    expect(onSelect).toHaveBeenCalledWith(r);
  });

  it('shows a short message when no category is on', () => {
    const el = document.createElement('div');
    renderList(el, [], ev());
    expect(el.querySelector('.card')).toBeNull();
    expect(el.textContent).toContain('kategori seçin');
  });

  it('puts a heading before the restaurants outside the map', () => {
    const el = document.createElement('div');
    renderList(el, [restaurant({ id: 'a' }), restaurant({ id: 'b' })], ev(), { outsideFrom: 1 });
    expect([...el.children].map((c) => c.className)).toEqual(['card card--p4', 'list__head', 'card card--p4']);
    renderList(el, [restaurant({ id: 'a' })], ev(), { outsideFrom: 0 });
    expect(el.firstElementChild!.textContent).toContain('Bu alanda restoran yok');
    renderList(el, [restaurant({ id: 'a' })], ev(), { outsideFrom: 1 });
    expect(el.querySelector('.list__head')).toBeNull();
  });

  it('escapes the restaurant name', () => {
    const el = document.createElement('div');
    renderList(el, [restaurant({ name: '<img src=x onerror=alert(1)>' })], ev());
    expect(el.querySelector('.card__name')!.innerHTML).toContain('&lt;img');
  });

  it('marks the selected card and opens the restaurant on a second click', () => {
    const el = document.createElement('div');
    const onSelect = vi.fn();
    const onOpen = vi.fn();
    const r = restaurant({ id: 'a' });
    renderList(el, [r, restaurant({ id: 'b', name: 'B' })], ev({ onSelect, onOpen }), { selectedId: 'a' });
    const [selected, other] = el.querySelectorAll('.card') as NodeListOf<HTMLElement>;
    expect(selected.classList.contains('is-selected')).toBe(true);
    expect(selected.querySelector('.card__hit')!.getAttribute('aria-current')).toBe('true');
    expect(selected.textContent).toContain('Detayları gör');
    expect(other.classList.contains('is-selected')).toBe(false);
    (selected.querySelector('.card__hit') as HTMLElement).click();
    expect(onOpen).toHaveBeenCalledWith(r);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('shows the given text when the list is empty', () => {
    const el = document.createElement('div');
    renderList(el, [], ev(), { empty: '“x” için sonuç yok.' });
    expect(el.textContent).toBe('“x” için sonuç yok.');
  });

  it('marks the visited cards and toggles the mark without a select', () => {
    const el = document.createElement('div');
    const onToggleVisited = vi.fn();
    const onSelect = vi.fn();
    const a = restaurant({ id: 'a' });
    renderList(el, [a, restaurant({ id: 'b' })], ev({ onToggleVisited, onSelect }), { visited: new Set(['a']) });
    const [first, second] = el.querySelectorAll('.card');
    expect(first.classList.contains('is-visited')).toBe(true);
    expect(first.querySelector('.visit')!.getAttribute('aria-pressed')).toBe('true');
    expect(second.querySelector('.visit')!.textContent).toBe('Gittim mi?');
    (first.querySelector('.visit') as HTMLElement).click();
    expect(onToggleVisited).toHaveBeenCalledWith(a);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
