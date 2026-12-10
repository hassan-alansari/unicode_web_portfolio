import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { StoreProvider, useStore } from '@/context/store-context';
import { AuthProvider } from '@/context/auth-context';

const CART_KEY = 'souq.cart.v1';
const FAVORITES_KEY = 'souq.favorites.v1';

function StoreProbe() {
  const { cart, favorites, addToCart, toggleFavorite } = useStore();
  return createElement(
    'div',
    null,
    createElement('output', { 'data-testid': 'stored-cart' }, JSON.stringify(cart)),
    createElement('output', { 'data-testid': 'stored-favorites' }, JSON.stringify(favorites)),
    createElement('button', { type: 'button', onClick: () => addToCart('sky-high-mascara', 2) }, 'Add cart item'),
    createElement('button', { type: 'button', onClick: () => toggleFavorite('cerave-cleanser') }, 'Toggle favorite'),
  );
}

function mountStore() {
  return render(createElement(AuthProvider, null, createElement(StoreProvider, null, createElement(StoreProbe))));
}

function readOutput(testId: string) {
  return JSON.parse(screen.getByTestId(testId).textContent ?? 'null');
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('store persistence', () => {
  it('restores cart and favorites after the provider is reloaded', async () => {
    const user = userEvent.setup();
    const firstMount = mountStore();

    await user.click(screen.getByRole('button', { name: 'Add cart item' }));
    await user.click(screen.getByRole('button', { name: 'Toggle favorite' }));
    expect(readOutput('stored-cart')).toEqual([{ id: 'sky-high-mascara', qty: 2 }]);
    expect(readOutput('stored-favorites')).toEqual(['cerave-cleanser']);

    firstMount.unmount();
    mountStore();

    expect(readOutput('stored-cart')).toEqual([{ id: 'sky-high-mascara', qty: 2 }]);
    expect(readOutput('stored-favorites')).toEqual(['cerave-cleanser']);
  });

  it('applies cart and favorite changes from another tab', () => {
    mountStore();
    const cartFromOtherTab = [{ id: 'cerave-cleanser', qty: 3 }];
    const favoritesFromOtherTab = ['fit-me-concealer', 'sky-high-mascara'];
    window.localStorage.setItem(CART_KEY, JSON.stringify(cartFromOtherTab));
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoritesFromOtherTab));

    fireEvent(
      window,
      new StorageEvent('storage', { key: CART_KEY, newValue: JSON.stringify(cartFromOtherTab) }),
    );
    fireEvent(
      window,
      new StorageEvent('storage', { key: FAVORITES_KEY, newValue: JSON.stringify(favoritesFromOtherTab) }),
    );

    expect(readOutput('stored-cart')).toEqual(cartFromOtherTab);
    expect(readOutput('stored-favorites')).toEqual(favoritesFromOtherTab);
  });

  it('ignores malformed JSON shapes and invalid cart or favorite entries', () => {
    window.localStorage.setItem(CART_KEY, JSON.stringify([
      null,
      { id: 'sky-high-mascara', qty: 'two' },
      { id: 'not-a-product', qty: 2 },
      { id: 'cerave-cleanser', qty: 2.5 },
      { id: 'fit-me-concealer', qty: 99 },
    ]));
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([
      null,
      42,
      'not-a-product',
      'cerave-cleanser',
      'cerave-cleanser',
    ]));

    mountStore();

    expect(readOutput('stored-cart')).toEqual([{ id: 'fit-me-concealer', qty: 10 }]);
    expect(readOutput('stored-favorites')).toEqual(['cerave-cleanser']);
  });

  it('uses empty cart and favorites for non-array or syntactically invalid stored values', () => {
    window.localStorage.setItem(CART_KEY, '{"id":"sky-high-mascara","qty":1}');
    window.localStorage.setItem(FAVORITES_KEY, '{not-json');

    mountStore();

    expect(readOutput('stored-cart')).toEqual([]);
    expect(readOutput('stored-favorites')).toEqual([]);
  });

  it('sanitizes malformed cart and favorite values received from another tab', () => {
    mountStore();
    window.localStorage.setItem(CART_KEY, JSON.stringify([null, { id: 'sky-high-mascara', qty: 0 }]));
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(['missing-product', null]));

    fireEvent(window, new StorageEvent('storage', { key: CART_KEY }));
    fireEvent(window, new StorageEvent('storage', { key: FAVORITES_KEY }));

    expect(readOutput('stored-cart')).toEqual([]);
    expect(readOutput('stored-favorites')).toEqual([]);
  });
});
