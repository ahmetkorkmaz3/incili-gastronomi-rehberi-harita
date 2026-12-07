import { describe, it, expect } from 'vitest';
import { decodeVisited, encodeVisited, readUrl, sharedMapUrl, writeUrl } from '../src/url';

describe('encodeVisited and decodeVisited', () => {
  it('give back the same ids', () => {
    const ids = new Set(['1195451', '1250084', '1251621', '1207867']);
    expect(decodeVisited(encodeVisited(ids))).toEqual(ids);
  });
  it('make a short text: only the gaps after the first id', () => {
    const s = encodeVisited(['1250084', '1250090', '1250100']);
    expect(s).toBe(`${(1250084).toString(36)}.6.a`);
  });
  it('leave out ids that are not numbers, and bad parts in a link', () => {
    expect(encodeVisited(['abc', '12'])).toBe('c');
    expect(decodeVisited('c.!!.1')).toEqual(new Set(['12', '13']));
    expect(decodeVisited('').size).toBe(0);
  });
});

describe('readUrl', () => {
  it('reads a plain link', () => {
    expect(readUrl('')).toEqual({ shared: null, categories: new Set(), restaurant: null });
  });
  it('reads the shared map, the categories and the restaurant', () => {
    const s = readUrl('?harita=c.1&kategori=p3,p4,wrong&restoran=1195451');
    expect(s.shared).toEqual(new Set(['12', '13']));
    expect(s.categories).toEqual(new Set(['p3', 'p4']));
    expect(s.restaurant).toBe('1195451');
  });
  it('takes every category as "all"', () => {
    expect(readUrl('?kategori=p5,p4,p3,p2,p1').categories.size).toBe(0);
  });
});

describe('writeUrl', () => {
  it('gives an empty text for the plain state', () => {
    expect(writeUrl({ shared: null, categories: new Set(), restaurant: null })).toBe('');
  });
  it('writes the categories in guide order, with plain commas', () => {
    expect(writeUrl({ shared: null, categories: new Set(['p3', 'p5']), restaurant: '7' })).toBe('?kategori=p5,p3&restoran=7');
  });
  it('makes a shared map link that readUrl reads back', () => {
    const url = sharedMapUrl('https://x.test/m/', new Set(['1195451', '1250084']));
    expect(readUrl(new URL(url).search).shared).toEqual(new Set(['1195451', '1250084']));
  });
});
