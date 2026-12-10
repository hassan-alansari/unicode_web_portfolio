import raw from '@/data/products.json';

export type Gender = 'Women' | 'Men' | 'Unisex';
export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  gender: Gender;
  price: number;
  image: string;
  description: string;
  size: string;
  sourceURL: string;
  priceStatus: 'verified' | 'indicative';
  priceCheckedAt: string;
  popularity: number;
  isNew: boolean;
  isOffer: boolean;
}

export const seedProducts = raw as Product[];

export const CATEGORY_ORDER = [
  'Makeup',
  'Skincare',
  'Perfumes',
  'Haircare',
  'Personal Care',
  'Fashion',
  'Accessories',
  'Sports & Fitness',
];

export const CATEGORY_NOTES: Record<string, string> = {
  Makeup: 'Colour, considered',
  Skincare: 'Rituals for the climate',
  Perfumes: 'Oud to citrus',
  Haircare: 'Through the humidity',
  'Personal Care': 'Daily essentials',
  Fashion: 'Pieces that stay',
  Accessories: 'The finishing detail',
  'Sports & Fitness': 'Move with intent',
};

export function categoriesFor(products: Product[]): string[] {
  const present = Array.from(new Set(products.map((p) => p.category)));
  const ordered = CATEGORY_ORDER.filter((c) => present.includes(c));
  return [...ordered, ...present.filter((c) => !CATEGORY_ORDER.includes(c))];
}

export function brandsFor(products: Product[]): string[] {
  return Array.from(new Set(products.map((p) => p.brand))).sort((a, b) => a.localeCompare(b));
}

export const GENDERS: Gender[] = ['Women', 'Men', 'Unisex'];

export function getProduct(products: Product[], id: string | undefined): Product | undefined {
  if (!id) return undefined;
  return products.find((p) => p.id === id);
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
