import { describe, it, expect, vi } from 'vitest';
import { createChecklist, groupForChecklist, SPLIT_FROM } from '../src/checklist';
import type { Restaurant } from '../src/types';
import { restaurant } from './fixtures';

/** `n` restaurants in one district of a region. */
const many = (city: string, district: string, n: number, from = 0): Restaurant[] =>
  Array.from({ length: n }, (_, i) => restaurant({ id: `${city}-${district}-${from + i}`, name: `R${from + i}`, city, district, category: 'p2' }));

describe('groupForChecklist', () => {
  it('keeps a small region in one group', () => {
    const groups = groupForChecklist(many('Hatay', 'Antakya', 5));
    expect(groups.map((g) => g.title)).toEqual(['Hatay']);
  });

  it('splits a big region by district, most first, and puts small districts at the end', () => {
    const data = [
      ...many('İstanbul', 'Kadıköy', 10),
      ...many('İstanbul', 'Beyoğlu', 20),
      ...many('İstanbul', 'Adalar', 2),
      ...many('İstanbul', '', 1),
    ];
    expect(data.length).toBeGreaterThan(SPLIT_FROM);
    const groups = groupForChecklist(data);
    expect(groups.map((g) => [g.title, g.items.length])).toEqual([
      ['İstanbul · Beyoğlu', 20],
      ['İstanbul · Kadıköy', 10],
      ['İstanbul · Diğer semtler', 3],
    ]);
  });

  it('puts the biggest region first and the most pearls first inside a group', () => {
    const data = [
      restaurant({ id: 'a', name: 'Zeki', city: 'Bursa', category: 'p2' }),
      restaurant({ id: 'b', name: 'Ali', city: 'Bursa', category: 'p2' }),
      restaurant({ id: 'c', name: 'Mavi', city: 'Bursa', category: 'p5' }),
      restaurant({ id: 'd', name: 'Tek', city: 'Hatay', category: 'p5' }),
    ];
    const groups = groupForChecklist(data);
    expect(groups.map((g) => g.title)).toEqual(['Bursa', 'Hatay']);
    expect(groups[0].items.map((r) => r.name)).toEqual(['Mavi', 'Ali', 'Zeki']);
  });
});

describe('createChecklist', () => {
  const data = [
    restaurant({ id: 'a', name: 'Aheste', city: 'İstanbul', district: 'Beyoğlu', category: 'p5' }),
    restaurant({ id: 'b', name: 'Şişçi', city: 'Adana', district: 'Seyhan', category: 'p1' }),
  ];
  const setup = (visited = new Set<string>()) => {
    const el = document.createElement('div');
    const onToggle = vi.fn((r: Restaurant) => (visited.has(r.id) ? visited.delete(r.id) : visited.add(r.id)));
    const onShare = vi.fn();
    const api = createChecklist(el, data, visited, { onToggle, onShare });
    return { el, api, onToggle, onShare, visited };
  };
  const head = (el: HTMLElement, title: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('.check-group__head')].find((h) => h.textContent!.includes(title))!;

  it('starts with closed groups that show their count, and the progress', () => {
    const { el } = setup(new Set(['a']));
    expect(el.querySelectorAll('.check-row')).toHaveLength(0);
    expect(head(el, 'İstanbul').textContent).toContain('1 / 1');
    expect(el.querySelector('.checklist__count')!.textContent).toContain('1 / 2');
    expect((el.querySelector('.checklist__share') as HTMLElement).hidden).toBe(false);
  });

  it('opens a group and marks a row with one tap', () => {
    const { el, api, onToggle } = setup();
    head(el, 'Adana').click();
    expect(head(el, 'Adana').getAttribute('aria-expanded')).toBe('true');
    const row = el.querySelector<HTMLButtonElement>('.check-row')!;
    expect(row.textContent).toContain('Şişçi');
    row.click();
    expect(onToggle).toHaveBeenCalledWith(data[1]);
    api.refresh();
    expect(el.querySelector('.check-row')!.classList.contains('is-on')).toBe(true);
    expect(el.querySelector('.check-row')!.getAttribute('aria-pressed')).toBe('true');
    expect(head(el, 'Adana').textContent).toContain('1 / 1');
    expect(el.querySelector('.checklist__done')!.textContent).toBe('1');
  });

  it('opens every group with a match while the user searches, without Turkish letters too', () => {
    const { el } = setup();
    const input = el.querySelector('input')!;
    input.value = 'sisci';
    input.dispatchEvent(new Event('input'));
    expect([...el.querySelectorAll('.check-row')].map((r) => r.textContent)).toEqual([expect.stringContaining('Şişçi')]);
    input.value = 'yok böyle';
    input.dispatchEvent(new Event('input'));
    expect(el.textContent).toContain('için sonuç yok');
  });

  it('hides the share button until the first mark, and shares on click', () => {
    const { el, onShare } = setup();
    const button = el.querySelector<HTMLButtonElement>('.checklist__share')!;
    expect(button.hidden).toBe(true);
    button.click();
    expect(onShare).toHaveBeenCalled();
  });

  it('escapes the restaurant names', () => {
    const el = document.createElement('div');
    createChecklist(el, [restaurant({ name: '<img src=x>', city: 'Bursa' })], new Set(), { onToggle: () => {}, onShare: () => {} });
    (el.querySelector('.check-group__head') as HTMLElement).click();
    expect(el.querySelector('img')).toBeNull();
  });
});
