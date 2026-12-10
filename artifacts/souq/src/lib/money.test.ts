import { describe, expect, it } from 'vitest';
import { deliveryFils, formatKWD, toFils } from './money';

describe('KWD and fils arithmetic', () => {
  it('converts decimal KWD values to whole fils', () => {
    expect(toFils(1.005)).toBe(1005);
    expect(toFils(0.1 + 0.2)).toBe(300);
    expect(toFils(4.47) + toFils(7.03)).toBe(11_500);
  });

  it('formats fils with exactly three decimal places', () => {
    expect(formatKWD(5_400)).toBe('5.400');
    expect(formatKWD(1_234_567)).toBe('1,234.567');
    expect(formatKWD(-1_250)).toBe('-1.250');
  });
});

describe('delivery pricing', () => {
  it('charges standard delivery below 25 KWD and waives it at 25 KWD', () => {
    expect(deliveryFils('standard', 24_999)).toBe(1_500);
    expect(deliveryFils('standard', 25_000)).toBe(0);
    expect(deliveryFils('standard', 25_001)).toBe(0);
  });

  it('charges express delivery at 3.500 KWD and waives delivery for an empty cart', () => {
    expect(deliveryFils('express', 5_400)).toBe(3_500);
    expect(deliveryFils('express', 25_000)).toBe(3_500);
    expect(deliveryFils('standard', 0)).toBe(0);
    expect(deliveryFils('express', 0)).toBe(0);
  });
});
