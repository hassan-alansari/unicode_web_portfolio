import type { Product } from './catalog';

/** All arithmetic happens in integer fils (1 KWD = 1000 fils). */
export const toFils = (kwd: number) => Math.round(kwd * 1000);

export function formatKWD(fils: number) {
  const sign = fils < 0 ? '-' : '';
  const abs = Math.abs(Math.round(fils));
  const whole = Math.floor(abs / 1000);
  const frac = String(abs % 1000).padStart(3, '0');
  return `${sign}${whole.toLocaleString('en-US')}.${frac}`;
}

/** Actual retailer "original" prices observed on 7 Dec 2026 for items on sale. Catalog price is the current price. */
export const RETAILER_ORIGINAL_KWD: Record<string, number> = {
  'cerave-cleanser': 4.7,
  'cerave-pm-lotion': 7.4,
  'cerave-hyaluronic-serum': 8.15,
};

/** Price charged in the demo: always the catalog (current retailer) price. */
export function unitFils(p: Product) {
  return toFils(p.price);
}

/** Original retailer price in fils, only when a real one is on record and higher. */
export function originalFils(p: Product): number | null {
  const o = RETAILER_ORIGINAL_KWD[p.id];
  if (!p.isOffer || o === undefined) return null;
  const f = toFils(o);
  return f > unitFils(p) ? f : null;
}

export const PRICES_CHECKED_LABEL = '7 Dec 2026';

export type DeliveryMethod = 'standard' | 'express';
export const DELIVERY = {
  standard: {
    label: 'Standard delivery',
    detail: '2 to 3 days across all six governorates',
    fils: 1500,
    freeOverFils: 25000,
  },
  express: {
    label: 'Express delivery',
    detail: 'Same or next day, order before 2 pm',
    fils: 3500,
    freeOverFils: null as number | null,
  },
} as const;

export function deliveryFils(method: DeliveryMethod, subtotal: number) {
  if (subtotal <= 0) return 0;
  const d = DELIVERY[method];
  if (d.freeOverFils !== null && subtotal >= d.freeOverFils) return 0;
  return d.fils;
}
