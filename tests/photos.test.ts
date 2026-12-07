import { describe, it, expect, vi, beforeEach } from 'vitest';
import { clearPhotoMemory, isOwner, loadPhotos, mediaUrl, pickPhotos } from '../src/photos';
import type { PlacePhoto } from '../src/photos';

const photo = (name: string, w: number, h: number, author = 'Someone'): PlacePhoto => ({
  name: `places/x/photos/${name}`,
  widthPx: w,
  heightPx: h,
  authorAttributions: [{ displayName: author, uri: `https://maps.google.com/${name}` }],
});

describe('isOwner', () => {
  it('finds the photos the restaurant uploaded', () => {
    expect(isOwner(photo('a', 1, 1, 'Havuş Lokantası'), 'Havuş')).toBe(true);
    expect(isOwner(photo('a', 1, 1, 'Aheste'), 'Aheste')).toBe(true);
    expect(isOwner(photo('a', 1, 1, 'Bob'), 'Aheste')).toBe(false);
  });
});

describe('pickPhotos', () => {
  it('puts landscape first, owner photos first inside each group, keeps Google order and drops small photos', () => {
    const list = [
      photo('portrait', 3000, 4000),
      photo('small-owner', 683, 385, 'Aheste'),
      photo('land-1', 4800, 3600),
      photo('owner-portrait', 1066, 1600, 'Aheste'),
      photo('land-2', 4032, 3024),
    ];
    expect(pickPhotos(list, 'Aheste').map((p) => p.name.split('/').pop())).toEqual(['land-1', 'land-2', 'owner-portrait', 'portrait']);
  });

  it('keeps at most the given number', () => {
    const list = Array.from({ length: 10 }, (_, i) => photo(String(i), 2000, 1500));
    expect(pickPhotos(list, 'X', 5)).toHaveLength(5);
  });
});

describe('loadPhotos', () => {
  beforeEach(() => clearPhotoMemory());

  const answer = (photos: PlacePhoto[]) =>
    vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ photos }) } as Response);

  it('asks Google once for each place and makes image addresses with the key', async () => {
    const fetcher = answer([photo('a', 2000, 1500, 'Ali')]);
    const list = await loadPhotos('PID', 'Aheste', 'KEY', fetcher);
    await loadPhotos('PID', 'Aheste', 'KEY', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe('https://places.googleapis.com/v1/places/PID');
    expect(fetcher.mock.calls[0][1].headers['X-Goog-FieldMask']).toBe('photos');
    expect(list).toEqual([{ src: mediaUrl('places/x/photos/a', 'KEY'), width: 2000, height: 1500, author: { displayName: 'Ali', uri: 'https://maps.google.com/a' } }]);
  });

  it('sends nothing without a key or a place id, and gives an empty list on an error', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await loadPhotos('PID', 'A', '', fetcher)).toEqual([]);
    expect(await loadPhotos('', 'A', 'KEY', fetcher)).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
    expect(await loadPhotos('PID', 'A', 'KEY', fetcher)).toEqual([]);
  });
});
