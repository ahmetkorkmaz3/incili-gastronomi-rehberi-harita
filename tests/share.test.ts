import { describe, it, expect } from 'vitest';
import { cheer, MAP_RATIO, outline, project, shareStats, shareText } from '../src/share';
import { restaurant } from './fixtures';

const data = [
  restaurant({ id: 'a', name: 'Zeytin', category: 'p1' }),
  restaurant({ id: 'b', name: 'Mikla', category: 'p4' }),
  restaurant({ id: 'c', name: 'TURK', category: 'p5' }),
  restaurant({ id: 'd', name: 'Çiya', category: 'p3' }),
];

describe('shareStats', () => {
  it('counts the visited restaurants for each rating, most pearls first', () => {
    const s = shareStats(data, new Set(['a', 'b', 'c']));
    expect(s.visited).toBe(3);
    expect(s.total).toBe(4);
    expect(s.starred).toBe(1);
    expect(s.byCategory.p3).toEqual({ visited: 0, total: 1 });
    expect(s.names).toEqual(['TURK', 'Mikla', 'Zeytin']);
  });
});

describe('share text', () => {
  it('asks the reader to make their own map and has the link', () => {
    const s = shareStats(data, new Set(['a']));
    const text = shareText(s, 'https://example.test/harita/');
    expect(text).toContain('4 restorandan 1 tanesine gittim');
    expect(text).toContain('https://example.test/harita/');
    expect(cheer(s)).toContain('Güzel bir başlangıç');
    expect(cheer(shareStats(data, new Set()))).toContain('işaretle');
  });
});

describe('the map in the image', () => {
  it('puts the corners of Turkey at the corners of the box', () => {
    const w = 600;
    const [x1, y1] = project(25.6, 42.15, 10, 20, w);
    const [x2, y2] = project(44.9, 35.8, 10, 20, w);
    expect([x1, y1]).toEqual([10, 20]);
    expect(x2).toBeCloseTo(610);
    expect(y2).toBeCloseTo(20 + w / MAP_RATIO);
  });

  it('reads the outer rings of the provinces and makes long rings shorter', () => {
    const ring = Array.from({ length: 900 }, (_, i) => [30 + i / 1000, 39] as [number, number]);
    const geo = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: [[ring], [[[1, 1], [2, 2], [1, 1]]]] } }],
    } as GeoJSON.FeatureCollection;
    const rings = outline(geo);
    expect(rings).toHaveLength(1);
    expect(rings[0].length).toBe(300);
    expect(outline(null)).toEqual([]);
  });
});

