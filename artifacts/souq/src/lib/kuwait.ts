export const GOVERNORATES = ['Capital', 'Hawalli', 'Farwaniya', 'Mubarak Al-Kabeer', 'Ahmadi', 'Jahra'] as const;

/** Kuwaiti mobile: 8 digits starting with 4, 5, 6 or 9; optional +965 / 00965 prefix. */
export function normalizeKuwaitPhone(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, '').replace(/^(\+965|00965)/, '');
  return /^[4569]\d{7}$/.test(digits) ? digits : null;
}
