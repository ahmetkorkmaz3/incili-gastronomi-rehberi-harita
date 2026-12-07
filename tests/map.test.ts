import { describe, it, expect, vi } from 'vitest';
import { createMap } from '../src/map';
import { restaurant } from './fixtures';

describe('createMap keyboard access', () => {
  it('opens a restaurant when Enter is pressed on its pin', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'clientWidth', { value: 800 });
    Object.defineProperty(el, 'clientHeight', { value: 600 });
    document.body.append(el);
    const onSelect = vi.fn();
    const r = restaurant({ category: 'p5' });
    createMap(el, [r], onSelect).setVisible(new Set(['p5']));

    const icon = el.querySelector('.pin-icon') as HTMLElement;
    icon.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', bubbles: true }));
    expect(onSelect).toHaveBeenCalledWith(r);
  });
});

describe('createMap focusUser', () => {
  const setup = () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'clientWidth', { value: 800 });
    Object.defineProperty(el, 'clientHeight', { value: 600 });
    document.body.append(el);
    const map = createMap(el, [restaurant({ lat: 38.42, lng: 27.14 })], vi.fn());
    return { el, map };
  };

  it('shows the user and moves the map when the user is in Turkey', () => {
    const { el, map } = setup();
    expect(map.focusUser(38.41, 27.13)).toBe(true);
    expect(el.querySelector('.user-dot')).not.toBeNull();
  });

  it('does nothing when the user is outside Turkey', () => {
    const { el, map } = setup();
    expect(map.focusUser(51.5, -0.12)).toBe(false);
    expect(el.querySelector('.user-dot')).toBeNull();
  });
});

describe('createMap list links', () => {
  const setup = () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'clientWidth', { value: 800 });
    Object.defineProperty(el, 'clientHeight', { value: 600 });
    document.body.append(el);
    const r = restaurant({ id: 'a', category: 'p4' });
    const map = createMap(el, [r], vi.fn());
    map.setVisible(new Set(['p4']));
    return { el, map, r };
  };

  it('tells the list about the view at once', () => {
    const { map } = setup();
    const onView = vi.fn();
    map.onViewChange(onView);
    expect(onView).toHaveBeenCalledTimes(1);
    expect(typeof onView.mock.calls[0][0].contains).toBe('function');
  });

  it('marks the pin of the restaurant under the pointer in the list', () => {
    const { el, map } = setup();
    map.highlight('a');
    expect(el.querySelector('.pin.is-highlight')).not.toBeNull();
    map.highlight(null);
    expect(el.querySelector('.pin.is-highlight')).toBeNull();
  });

  it('zooms to a restaurant from the list and marks its pin', () => {
    const { el, map } = setup();
    expect(map.focusRestaurant('a')).toBe(true);
    expect(el.querySelector('.pin.is-highlight')).not.toBeNull();
    expect(map.focusRestaurant('unknown')).toBe(false);
  });
});

describe('createMap visited', () => {
  it('puts a check on the pins of the visited restaurants and takes it away again', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'clientWidth', { value: 800 });
    Object.defineProperty(el, 'clientHeight', { value: 600 });
    document.body.append(el);
    const map = createMap(el, [restaurant({ id: 'a', category: 'p5' })], vi.fn());
    map.setVisible(new Set(['p5']));
    map.setVisited(new Set(['a']));
    expect(el.querySelector('.pin--visited .pin__check')).not.toBeNull();
    map.setVisited(new Set());
    expect(el.querySelector('.pin--visited')).toBeNull();
  });
});
