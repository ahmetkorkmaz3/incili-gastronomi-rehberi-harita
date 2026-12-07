import { describe, it, expect } from 'vitest';
import { matches, normalize } from '../src/search';
import { restaurant } from './fixtures';

describe('normalize', () => {
  it('ignores case and the marks on Turkish letters', () => {
    expect(normalize('  ŞİŞÇİ   Kebap ')).toBe('sisci kebap');
    expect(normalize('Işık Ğ Ü Ö')).toBe('isik g u o');
  });
});

describe('matches', () => {
  const r = restaurant({ name: 'Volkan Şişçi', city: 'Adana', district: 'Seyhan', cuisine: 'Et/Kebap', category: 'p3' });

  it('finds a restaurant by name, region, district, cuisine or rating, with or without Turkish letters', () => {
    expect(matches(r, 'sisci')).toBe(true);
    expect(matches(r, 'adana')).toBe(true);
    expect(matches(r, 'seyhan kebap')).toBe(true);
    expect(matches(r, '3 inci')).toBe(true);
  });

  it('needs every word of the query', () => {
    expect(matches(r, 'şişçi izmir')).toBe(false);
  });

  it('keeps all restaurants for an empty query', () => {
    expect(matches(r, '   ')).toBe(true);
  });
});
