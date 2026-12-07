import type { Category } from './types';

export interface CategoryInfo {
  key: Category;
  /** The number of pearls. */
  pearls: number;
  label: string;
  /** A short label for small screens. */
  short: string;
  /** What the rating means, in the words of the book. */
  meaning: string;
  /** One sentence more about the rating. */
  detail: string;
  color: string;
}

/** Highest first. The order also sets the filter order. */
export const CATEGORIES: CategoryInfo[] = [
  { key: 'p5', pearls: 5, label: '5 İnci', short: '5', color: '#4A1830',
    meaning: 'Sıra dışı bir deneyim.',
    detail: 'Rehberin en yüksek puanı. Yemek, servis ve mekân bir arada iz bırakır.' },
  { key: 'p4', pearls: 4, label: '4 İnci', short: '4', color: '#6E2846',
    meaning: 'Mükemmel.',
    detail: 'Lezzeti, servisi ve sunumu yüksek düzeyde olan restoranlar.' },
  { key: 'p3', pearls: 3, label: '3 İnci', short: '3', color: '#94456A',
    meaning: 'Çok iyi.',
    detail: 'Mutfağı güçlü, tekrar gitmeye değer restoranlar.' },
  { key: 'p2', pearls: 2, label: '2 İnci', short: '2', color: '#B07A92',
    meaning: 'İyi.',
    detail: 'Özenli bir mutfak ve dengeli bir fiyat-kalite oranı.' },
  { key: 'p1', pearls: 1, label: '1 İnci', short: '1', color: '#8C8487',
    meaning: 'Gitmeye değer.',
    detail: 'Bir yemeği ya da bir lezzetiyle öne çıkan, yolunuzun üstündeyse uğranacak yerler.' },
];

export const categoryInfo = (key: Category): CategoryInfo =>
  CATEGORIES.find((c) => c.key === key)!;

/** Five-pearl pins are never grouped on the map. */
export const isTop = (key: Category): boolean => key === 'p5';

/** How the guide rates. Shown at the bottom of the category guide. */
export const STAR_CRITERIA =
  'Gönüllü ve gizli yaklaşık 200 müfettiş, son 18 ayda gittikleri restoranları değerlendirir. Puan; malzeme, lezzet, servis, sunum, dekorasyon ve fiyat-kalite dengesine bakar.';
