import { describe as group, it, expect } from 'vitest';
import { describe, locative, placeName, priceText } from '../src/describe';
import { restaurant } from './fixtures';

group('locative', () => {
  it('follows vowel harmony and hard consonants', () => {
    expect(locative('İzmir')).toBe("İzmir'de");
    expect(locative('Bodrum')).toBe("Bodrum'da");
    expect(locative('Ürgüp')).toBe("Ürgüp'te");
    expect(locative('Marmaris')).toBe("Marmaris'te");
    expect(locative('Kırklareli')).toBe("Kırklareli'nde");
  });
});

group('placeName', () => {
  it('puts the district before the region, once', () => {
    expect(placeName({ city: 'İstanbul', district: 'Beyoğlu' })).toBe('Beyoğlu, İstanbul');
    expect(placeName({ city: 'Fethiye', district: 'Fethiye' })).toBe('Fethiye');
    expect(placeName({ city: 'Bursa', district: '' })).toBe('Bursa');
  });
});

group('describe', () => {
  it('writes city, cuisine, pearls and price', () => {
    const text = describe(restaurant({ city: 'İzmir', cuisine: 'Akdeniz Mutfağı', category: 'p5', price: '₺₺₺₺' }));
    expect(text).toBe("İzmir'de Akdeniz mutfağı sunan bir restoran. Rehberde 5 inci aldı: sıra dışı bir deneyim. Fiyat düzeyi çok yüksek (kişi başı 12.000 TL üstü).");
  });

  it('keeps a lower case cuisine and says when the place is new', () => {
    const text = describe(restaurant({ city: 'Bodrum', cuisine: 'Şef Restoranı', category: 'p3', price: '₺', isNew: true }));
    expect(text).toContain("Bodrum'da şef restoranı sunan bir restoran.");
    expect(text).toContain('3 inci');
    expect(text).toContain('2026’da açıldı.');
  });
});

group('priceText', () => {
  it('gives the range from the book', () => {
    expect(priceText('₺₺')).toContain('3.000–6.000');
    expect(priceText('')).toBe('');
  });
});
