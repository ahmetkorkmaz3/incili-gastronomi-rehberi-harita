import { describe, it, expect } from 'vitest';
import { parseBlock, parseIndex, joinParagraph, sectionOf } from '../scripts/lib/pdf.mjs';
import { buildRestaurant, displayName, districtFromGoogle, districtOf, titleCase } from '../scripts/lib/build.mjs';
import { idOf } from '../scripts/lib/id.mjs';
import { precisionOf, sameProvince } from '../scripts/lib/google.mjs';

describe('sectionOf', () => {
  it('reads the region and the list from an index header', () => {
    expect(sectionOf('   İstanbul Deniz Ürünleri Restoranları')).toEqual({ region: 'İstanbul', list: 'deniz' });
    expect(sectionOf('Muğla Bodrum Restoranları')).toEqual({ region: 'Bodrum', list: 'restoran' });
    expect(sectionOf('İstanbul Meyhaneleri')).toEqual({ region: 'İstanbul', list: 'meyhane' });
    expect(sectionOf('Dizin')).toBeNull();
  });
});

describe('parseIndex', () => {
  it('reads rows and joins a name or a type that goes on to the next line', () => {
    const text = [
      '                       İstanbul Restoranları',
      'İsim                                    Tür                     İnci   Sayfa',
      'AHESTE                                  Akdeniz Mutfağı         5      14',
      '',
      'MAHİR LOKANTASI                         Türk Mutfağı/Yöresel    4      33',
      '                                        Yemekler',
      'KELEBEK RESTORAN PAÇA BEYRAN VE KEBAP   Beyran/Et/Kebap         1      245',
      'SALONU',
      '                                     Dizin',
    ].join('\n');
    expect(parseIndex(text)).toEqual([
      { name: 'AHESTE', type: 'Akdeniz Mutfağı', pearls: 5, page: 14, region: 'İstanbul', list: 'restoran' },
      { name: 'MAHİR LOKANTASI', type: 'Türk Mutfağı/Yöresel Yemekler', pearls: 4, page: 33, region: 'İstanbul', list: 'restoran' },
      { name: 'KELEBEK RESTORAN PAÇA BEYRAN VE KEBAP SALONU', type: 'Beyran/Et/Kebap', pearls: 1, page: 245, region: 'İstanbul', list: 'restoran' },
    ]);
  });
});

describe('parseBlock', () => {
  it('splits the two header columns and joins the description', () => {
    const block = parseBlock([
      '',
      '                                    Türk Mutfağı',
      '',
      'Rezervasyon: 0536 288 41 42                      Fairmont Quasar İstanbul, Büyükdere Cad.',
      'Pazartesi-Cumartesi: 16:00-23:00                 No:76B, Mecidiyeköy',
      'Fiyat Aralığı: ₺₺₺₺',
      '',
      'Şef ve aynı zamanda araştır-',
      'macı bir isim.',
    ]);
    expect(block).toEqual({
      cuisine: 'Türk Mutfağı',
      phone: '0536 288 41 42',
      hours: ['Pazartesi-Cumartesi: 16:00-23:00'],
      price: '₺₺₺₺',
      address: 'Fairmont Quasar İstanbul, Büyükdere Cad. No:76B, Mecidiyeköy',
      description: 'Şef ve aynı zamanda araştırmacı bir isim.',
    });
  });

  it('keeps an address line after the price line and stops at the description', () => {
    const block = parseBlock([
      '                              Yöresel Mutfak',
      'Rezervasyon: 0422 325 17 26            Turgut Özal, Fahri Kayahan Bulvarı No:19,',
      'Fiyat Aralığı: ₺                       Yeşilyurt',
      '1977’den bu yana fırında pişen kaburga.',
    ]);
    expect(block.address).toBe('Turgut Özal, Fahri Kayahan Bulvarı No:19, Yeşilyurt');
    expect(block.price).toBe('₺');
    expect(block.description).toBe('1977’den bu yana fırında pişen kaburga.');
  });
});

describe('joinParagraph', () => {
  it('keeps a hyphen before a capital letter', () => {
    expect(joinParagraph(['Bodrum-', 'Milas yolu'])).toBe('Bodrum- Milas yolu');
  });
});

describe('build helpers', () => {
  it('writes book capitals as a title', () => {
    expect(titleCase('HERİSE İSTANBUL')).toBe('Herise İstanbul');
    expect(titleCase('BARBAROS BAĞ EVİ & RESTAURANT')).toBe('Barbaros Bağ Evi & Restaurant');
    expect(titleCase('ÇİYA SOFRASI VE KEBAP')).toBe('Çiya Sofrası ve Kebap');
    expect(titleCase('YAPRAK DÖNER (HASAN USTA)')).toBe('Yaprak Döner (Hasan Usta)');
  });

  it('takes the district from the end of the address', () => {
    expect(districtOf('Kuruçeşme Cad. No:19, Beşiktaş')).toBe('Beşiktaş');
    expect(districtOf('Akçeli 1. Apt D:74, Seyhan/Çukurova')).toBe('Seyhan');
    expect(districtOf('Cumhuriyet Cad. No:12')).toBe('');
  });

  it('makes a stable slug id', () => {
    expect(idOf({ name: 'HERİSE İSTANBUL', region: 'İstanbul' })).toBe('herise-istanbul-istanbul');
    expect(idOf({ name: 'ŞİŞ & KEBAP', region: 'Adana' })).toBe('sis-ve-kebap-adana');
  });

  const parsed = { name: 'AHESTE', pearls: 5, region: 'İstanbul', list: 'restoran', price: '₺₺₺', cuisine: 'Akdeniz Mutfağı', address: 'Meşrutiyet Cad. No:107, Beyoğlu', phone: '0212', hours: [], page: 14 };

  it('builds a restaurant, and a hand-set position wins', () => {
    const r = buildRestaurant(parsed, '7', { lat: 41, lng: 28.9, precision: 'street' });
    expect(r).toMatchObject({ id: '7', name: 'Aheste', category: 'p5', city: 'İstanbul', district: 'Beyoğlu', precision: 'street', lat: 41 });
    expect(buildRestaurant(parsed, '7', { lat: 41, lng: 28.9, precision: 'street' }, { lat: 41.03, lng: 28.97 })).toMatchObject({ lat: 41.03, precision: 'manual' });
  });

  it('gives null when there is no position', () => {
    expect(buildRestaurant(parsed, '7', { precision: 'none' })).toBeNull();
  });
});

describe('displayName', () => {
  it('takes the casing from the description when the name is there', () => {
    expect(displayName('SUNSET GRILL & BAR', 'Sunset Grill & Bar, Boğaz manzarası')).toBe('Sunset Grill & Bar');
    expect(displayName('ALAF', 'ALAF yazıyla')).toBe('Alaf');
  });

  it('keeps a foreign "i" and a Turkish "ı" apart in title case', () => {
    expect(displayName('SUNSET GRILL & BAR', '')).toBe('Sunset Grill & Bar');
    expect(displayName('CHACHA BALIK', '')).toBe('Chacha Balık');
    expect(displayName('STÜDYO PİZZA', '')).toBe('Stüdyo Pizza');
  });
});

describe('google helpers', () => {
  it('rates a food place as poi and a plain address lower', () => {
    expect(precisionOf(['restaurant', 'food', 'point_of_interest'])).toBe('poi');
    expect(precisionOf(['turkish_restaurant'])).toBe('poi');
    expect(precisionOf(['street_address'])).toBe('address');
    expect(precisionOf(['route'])).toBe('street');
    expect(precisionOf(['sublocality'])).toBe('district');
  });

  it('checks the province without Turkish letters', () => {
    expect(sameProvince('Meşrutiyet Cd. No:107, 34430 Beyoğlu/İstanbul, Türkiye', 'İstanbul')).toBe(true);
    expect(sameProvince('Kordon, 35220 Konak/Izmir, Türkiye', 'İzmir')).toBe(true);
    expect(sameProvince('Bodrum/Muğla, Türkiye', 'İstanbul')).toBe(false);
  });
});

describe('districtFromGoogle', () => {
  it('reads the district before the province in a Google address', () => {
    expect(districtFromGoogle('Asmalı Mescit, Meşrutiyet Cd. No:107 F, 34430 Beyoğlu/İstanbul', 'İstanbul')).toBe('Beyoğlu');
    expect(districtFromGoogle('Kordon, 35220 Konak/Izmir, Türkiye', 'İzmir')).toBe('Konak');
    expect(districtFromGoogle('Bir yer, Ankara', 'Ankara')).toBe('');
  });

  it('uses the Google district in a province region, and the book in Bodrum', () => {
    const base = { name: 'X', pearls: 3, list: 'restoran', price: '', cuisine: '', phone: '', hours: [], page: 1 };
    const geo = { lat: 1, lng: 1, precision: 'poi', found: 'X, Nispetiye Cd. No:1, 34337 Beşiktaş/İstanbul' };
    expect(buildRestaurant({ ...base, region: 'İstanbul', address: 'Nispetiye Cad. No:1, Etiler' }, '1', geo).district).toBe('Beşiktaş');
    const bodrum = { lat: 1, lng: 1, precision: 'poi', found: 'X, 48400 Bodrum/Muğla' };
    expect(buildRestaurant({ ...base, region: 'Bodrum', address: 'Cumhuriyet Cad. No:2, Yalıkavak' }, '2', bodrum).district).toBe('Yalıkavak');
  });
});
