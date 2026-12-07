import { describe, it, expect } from 'vitest';
import { distanceKm, nearest } from '../src/nearest';
import { restaurant } from './fixtures';

describe('distanceKm', () => {
  it('gives the distance between two points in kilometres', () => {
    // Istanbul (Taksim) to Ankara (Kızılay): about 350 km in a straight line.
    const km = distanceKm(41.037, 28.985, 39.921, 32.854);
    expect(km).toBeGreaterThan(340);
    expect(km).toBeLessThan(360);
  });

  it('gives zero for the same point', () => {
    expect(distanceKm(38.4, 27.1, 38.4, 27.1)).toBe(0);
  });
});

describe('nearest', () => {
  const data = [
    restaurant({ id: 'far', lat: 41.0, lng: 29.0 }),
    restaurant({ id: 'near', lat: 38.42, lng: 27.14 }),
    restaurant({ id: 'mid', lat: 38.7, lng: 27.5 }),
  ];

  it('gives the restaurants closest to a point, closest first', () => {
    expect(nearest(data, 38.41, 27.13, 2).map((r) => r.id)).toEqual(['near', 'mid']);
  });

  it('gives all restaurants when there are fewer than asked', () => {
    expect(nearest(data, 38.41, 27.13, 10)).toHaveLength(3);
  });
});
