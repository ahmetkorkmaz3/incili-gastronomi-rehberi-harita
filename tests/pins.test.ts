import { describe, it, expect } from 'vitest';
import { pearlRow, pinHtml, pinSize } from '../src/pins';
import { restaurant } from './fixtures';

const render = (html: string) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.firstElementChild as HTMLElement;
};

describe('pinHtml', () => {
  it('shows the number of pearls with the category class', () => {
    const el = render(pinHtml(restaurant()));
    expect(el.classList.contains('pin--p4')).toBe(true);
    expect(el.querySelector('.pin__num')!.textContent).toBe('4');
  });

  it('puts a check on the pin of a visited restaurant', () => {
    const el = render(pinHtml(restaurant(), true));
    expect(el.classList.contains('pin--visited')).toBe(true);
    expect(el.querySelector('.pin__check')).not.toBeNull();
    expect(render(pinHtml(restaurant())).querySelector('.pin__check')).toBeNull();
  });

  it('escapes the restaurant name', () => {
    expect(pinHtml(restaurant({ name: 'A<b>' }))).toContain('A&lt;b&gt;');
  });

  it('gives the pin a pointer at the bottom, so the tip marks the place', () => {
    const four = pinSize('p4');
    expect(four.anchor).toEqual([four.width / 2, four.height]);
    expect(pinSize('p5').width).toBeGreaterThan(four.width);
    expect(four.width).toBeGreaterThan(pinSize('p3').width);
    expect(pinSize('p3').width).toBeGreaterThan(pinSize('p1').width);
  });
});

describe('pearlRow', () => {
  it('draws one pearl for each point and names the count', () => {
    const el = render(pearlRow('p3'));
    expect(el.querySelectorAll('.pearl')).toHaveLength(3);
    expect(el.getAttribute('aria-label')).toBe('3 inci');
  });
});
