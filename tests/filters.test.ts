import { describe, it, expect, vi } from 'vitest';
import { countByCategory, toggle, pick, renderFilters } from '../src/filters';
import type { Category } from '../src/types';
import { restaurant } from './fixtures';

const data = [
  restaurant({ id: '1', category: 'p5' }),
  restaurant({ id: '2', category: 'p3' }),
  restaurant({ id: '3', category: 'p3' }),
  restaurant({ id: '4', category: 'p1' }),
];
const counts = { p5: 1, p4: 0, p3: 2, p2: 0, p1: 1 };

describe('countByCategory', () => {
  it('counts each category, zero included', () => {
    expect(countByCategory(data)).toEqual(counts);
  });
});

describe('toggle', () => {
  it('returns a new set without changing the input', () => {
    const input = new Set<Category>(['p3']);
    const out = toggle(input, 'p3');
    expect(out.size).toBe(0);
    expect(input.has('p3')).toBe(true);
  });
  it('adds a missing category', () => {
    expect(toggle(new Set<Category>(), 'p3').has('p3')).toBe(true);
  });
});

describe('pick', () => {
  it('shows only the tapped category when all show', () => {
    expect(pick(new Set(), 'p3')).toEqual(new Set(['p3']));
  });
  it('adds a second category, and takes it away on a second tap', () => {
    const two = pick(new Set<Category>(['p3']), 'p4');
    expect(two).toEqual(new Set(['p3', 'p4']));
    expect(pick(two, 'p4')).toEqual(new Set(['p3']));
  });
  it('goes back to all when the last category goes away or every category is on', () => {
    expect(pick(new Set<Category>(['p3']), 'p3').size).toBe(0);
    expect(pick(new Set<Category>(['p5', 'p4', 'p3', 'p2']), 'p1').size).toBe(0);
  });
});

describe('renderFilters', () => {
  const setup = () => {
    const el = document.createElement('nav');
    const onChange = vi.fn();
    renderFilters(el, counts, onChange);
    return { el, onChange, buttons: el.querySelectorAll('button') };
  };

  it('makes an "all" button and five rating buttons, with "all" on', () => {
    const { buttons } = setup();
    expect(buttons).toHaveLength(6);
    expect(buttons[0].textContent).toContain('Tümü');
    expect(buttons[0].textContent).toContain('4');
    expect(buttons[3].textContent).toContain('3 İnci');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    [1, 2, 3, 4, 5].forEach((i) => expect(buttons[i].getAttribute('aria-pressed')).toBe('false'));
  });

  it('shows only the tapped category, then all again from the "all" button', () => {
    const { buttons, onChange } = setup();
    buttons[3].click();
    expect(onChange).toHaveBeenLastCalledWith(new Set(['p3']), new Set(['p3']));
    expect(buttons[3].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
    buttons[0].click();
    expect(onChange).toHaveBeenLastCalledWith(new Set(['p5', 'p4', 'p3', 'p2', 'p1']), new Set());
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
  });

  it('starts with the initial categories on', () => {
    const el = document.createElement('nav');
    renderFilters(el, counts, () => {}, new Set(['p3']));
    const b = el.querySelectorAll('button');
    expect(b[0].getAttribute('aria-pressed')).toBe('false');
    expect(b[3].getAttribute('aria-pressed')).toBe('true');
  });
});
