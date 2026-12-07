/* Restaurant photos from Google Maps, loaded live when the details window opens.
   Google's terms do not allow us to store the photos or their names, so the site asks for them each time.
   Only the details window asks: the pins and the list send no request.
   The key is a browser key, locked to the site address in the Google Cloud console. */

export interface Author {
  displayName: string;
  uri?: string;
}

/** One photo as the Places API (New) gives it. */
export interface PlacePhoto {
  /** "places/…/photos/…". It changes over time: never store it. */
  name: string;
  widthPx: number;
  heightPx: number;
  authorAttributions?: Author[];
}

export interface Photo {
  src: string;
  width: number;
  height: number;
  author: Author | null;
}

/** The key from the build (VITE_GOOGLE_MAPS_BROWSER_KEY). Without it, the site shows no photos. */
export const browserKey = (): string => import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY ?? '';

/** Photos smaller than this look soft in the details window. */
const MIN_WIDTH = 800;

const fold = (s: string): string =>
  s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** True when the restaurant itself uploaded the photo: the author has the name of the place. */
export function isOwner(p: PlacePhoto, placeName: string): boolean {
  const a = fold(p.authorAttributions?.[0]?.displayName ?? '');
  const b = fold(placeName);
  return a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a));
}

/**
 * The best photos for the details window, at most `max`.
 * The frame is landscape (4:3), so landscape photos come first: a portrait photo loses its top and bottom.
 * Inside landscape and inside portrait, the photos of the restaurant itself (usually professional) come first.
 * Inside each group Google's own order stays: Google puts the best photos first.
 * Small photos stay out.
 */
export function pickPhotos(photos: PlacePhoto[], placeName: string, max = 5): PlacePhoto[] {
  const score = (p: PlacePhoto) => (p.widthPx >= p.heightPx ? 2 : 0) + (isOwner(p, placeName) ? 1 : 0);
  return photos
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.widthPx >= MIN_WIDTH)
    .sort((a, b) => score(b.p) - score(a.p) || a.i - b.i)
    .slice(0, max)
    .map(({ p }) => p);
}

/** The image address. The browser loads it straight from Google. */
export const mediaUrl = (photoName: string, key: string, width = 1000): string =>
  `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${width}&key=${encodeURIComponent(key)}`;

/** Photos asked for in this visit. Kept only in memory, so a second open sends no request. */
const memory = new Map<string, Promise<Photo[]>>();

/** Loads the photos of one place. Gives an empty list on any error. */
export function loadPhotos(placeId: string, placeName: string, key = browserKey(), fetcher: typeof fetch = fetch): Promise<Photo[]> {
  if (!key || !placeId) return Promise.resolve([]);
  const known = memory.get(placeId);
  if (known) return known;
  const job = fetcher(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'photos' },
  })
    .then((res) => (res.ok ? res.json() : { photos: [] }))
    .then((j: { photos?: PlacePhoto[] }) =>
      pickPhotos(j.photos ?? [], placeName).map((p) => ({
        src: mediaUrl(p.name, key),
        width: p.widthPx,
        height: p.heightPx,
        author: p.authorAttributions?.[0] ?? null,
      })),
    )
    .catch(() => []);
  memory.set(placeId, job);
  // A failed or empty answer can be asked for again later.
  job.then((list) => {
    if (list.length === 0) memory.delete(placeId);
  });
  return job;
}

/** For the tests. */
export const clearPhotoMemory = (): void => memory.clear();
