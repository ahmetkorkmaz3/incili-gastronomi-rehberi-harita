import type { Restaurant } from '../src/types';

export const restaurant = (over: Partial<Restaurant> = {}): Restaurant => ({
  id: '1',
  name: 'Ada Restaurant',
  category: 'p4',
  city: 'Fethiye',
  district: 'Fethiye',
  section: 'restoran',
  price: '₺₺₺',
  cuisine: 'Akdeniz Mutfağı',
  address: 'Karagözler Mah. Fevzi Çakmak Cad. No:1, Fethiye',
  phone: '0252 612 00 00',
  hours: ['Her gün: 12:00-24:00'],
  lat: 36.65,
  lng: 29.1,
  precision: 'poi',
  page: 186,
  isNew: false,
  ...over,
});
