import type { Restaurant } from './types';

const EARTH_KM = 6371;
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** The straight-line distance between two points on the earth, in kilometres. */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(a));
}

/** The `count` restaurants closest to a point, closest first. */
export function nearest(data: Restaurant[], lat: number, lng: number, count: number): Restaurant[] {
  return data
    .map((r) => ({ r, km: distanceKm(lat, lng, r.lat, r.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
    .map((x) => x.r);
}
