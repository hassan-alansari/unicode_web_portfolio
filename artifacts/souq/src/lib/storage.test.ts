import { afterEach, describe, expect, it } from 'vitest';
import { readJSON, writeJSON } from '@/lib/storage';

afterEach(() => {
  window.localStorage.clear();
});

describe('local storage JSON helpers', () => {
  it('returns the provided fallback when stored JSON is malformed', () => {
    window.localStorage.setItem('broken-value', '{"items":');

    expect(readJSON('broken-value', ['fallback'])).toEqual(['fallback']);
  });

  it('returns the fallback when a key is missing', () => {
    expect(readJSON('missing-value', { ready: false })).toEqual({ ready: false });
  });

  it('writes and reads JSON values', () => {
    writeJSON('saved-value', { product: 'sky-high-mascara', qty: 2 });

    expect(readJSON('saved-value', null)).toEqual({ product: 'sky-high-mascara', qty: 2 });
  });
});
