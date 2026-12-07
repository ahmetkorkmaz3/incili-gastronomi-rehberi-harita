/** The pearl rating: p5 is five pearls, p1 is one pearl. */
export type Category = 'p5' | 'p4' | 'p3' | 'p2' | 'p1';

/** The list of the book the restaurant comes from. */
export type Section = 'restoran' | 'deniz' | 'et-kebap' | 'meyhane';

/** How exact the map position is. 'district' means only the district centre. */
export type Precision = 'manual' | 'poi' | 'address' | 'street' | 'district';

export interface Restaurant {
  /** A number as text. It goes into links and saved marks, so it never changes. */
  id: string;
  name: string;
  category: Category;
  /** The region of the book: İstanbul, Bodrum, Adana… */
  city: string;
  /** The last part of the address: Beyoğlu, Seyhan… */
  district: string;
  section: Section;
  price: string;
  cuisine: string;
  address: string;
  phone: string;
  hours: string[];
  lat: number;
  lng: number;
  precision: Precision;
  /** The Google Maps place id, when the position came from Google. */
  placeId?: string;
  /** The printed page in the book. */
  page: number;
  isNew: boolean;
}
