import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import App from '@/App';

const CART_KEY = 'souq.cart.v1';
const ORDERS_KEY = 'souq.orders.v1';

function mountAt(path: string, cart = [{ id: 'sky-high-mascara', qty: 1 }]) {
  window.localStorage.clear();
  window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
  window.history.replaceState({}, '', path);
  return render(createElement(App));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('cart page', () => {
  it('keeps quantities within the maximum and calculates line and cart totals in fils', async () => {
    mountAt('/cart', [{ id: 'sky-high-mascara', qty: 10 }]);

    expect(await screen.findByTestId('text-qty-sky-high-mascara')).toHaveTextContent('10');
    expect(screen.getByTestId('button-increase-sky-high-mascara')).toBeDisabled();
    expect(screen.getByTestId('text-line-total-sky-high-mascara')).toHaveTextContent('54.000');
    expect(screen.getByTestId('text-subtotal')).toHaveTextContent('54.000 KWD');
    expect(screen.getByTestId('text-total')).toHaveTextContent('54.000 KWD');

    await userEvent.click(screen.getByTestId('button-decrease-sky-high-mascara'));
    expect(screen.getByTestId('text-qty-sky-high-mascara')).toHaveTextContent('9');
    expect(screen.getByTestId('text-line-total-sky-high-mascara')).toHaveTextContent('48.600');
  });

  it('shows free standard delivery when the subtotal exceeds 25 KWD', async () => {
    mountAt('/cart', [{ id: 'versace-bright-crystal', qty: 1 }]);

    expect(await screen.findByTestId('text-subtotal')).toHaveTextContent('26.950 KWD');
    expect(screen.getByText('Standard delivery').parentElement).toHaveTextContent('Free');
    expect(screen.getByTestId('text-total')).toHaveTextContent('26.950 KWD');
    expect(screen.getByTestId('text-free-delivery')).toHaveTextContent('Standard delivery is on us.');
  });

  it('does not allow a cart quantity below one', async () => {
    mountAt('/cart');

    expect(await screen.findByTestId('text-qty-sky-high-mascara')).toHaveTextContent('1');
    expect(screen.getByTestId('button-decrease-sky-high-mascara')).toBeDisabled();
  });
});

describe('checkout and order confirmation pages', () => {
  it('completes and confirms a demo order when browser storage is unavailable', async () => {
    const storageBlocked = () => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    };
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(storageBlocked);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(storageBlocked);
    const user = userEvent.setup();

    window.history.replaceState({}, '', '/product/sky-high-mascara');
    render(createElement(App));

    await user.click(screen.getByTestId('button-add-to-cart'));
    await user.click(await screen.findByTestId('link-view-bag'));
    await user.click(await screen.findByTestId('link-checkout'));

    const fields: Record<string, string> = {
      fullName: 'Bader Al Sabah',
      phone: '+965 9123 4567',
      email: 'bader@example.com',
      area: 'Salmiya',
      block: '4',
      street: 'Gulf Road',
      building: '12',
    };
    for (const [name, value] of Object.entries(fields)) {
      await user.type(screen.getByTestId(`input-${name}`), value);
    }
    await user.selectOptions(screen.getByTestId('select-governorate'), 'Hawalli');
    await user.click(screen.getByTestId('checkbox-acknowledge'));
    await user.click(screen.getByTestId('button-place-order'));

    expect(await screen.findByText('Demo order placed', {}, { timeout: 3_000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Shukran, Bader.' })).toBeInTheDocument();
    expect(screen.getByTestId('row-order-sky-high-mascara')).toBeInTheDocument();
    expect(screen.getByTestId('text-order-total')).toHaveTextContent('6.900 KWD');
    expect(screen.getByTestId('text-order-address')).toHaveTextContent('Salmiya, Hawalli');
    expect(screen.getByText(/no payment was taken and nothing will be delivered/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/card number|security code|expiry/i)).not.toBeInTheDocument();
    expect(getItem).toHaveBeenCalled();
    expect(setItem).toHaveBeenCalled();
  });

  it('requires delivery details and explicit demo consent, then confirms a demo order', async () => {
    mountAt('/checkout');
    expect(screen.getByText(/we never ask for card details/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/card number|security code|expiry/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId('button-place-order'));
    expect(await screen.findByText('Full name is required')).toBeInTheDocument();
    expect(screen.getByText(/8-digit Kuwaiti number/i)).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Choose a governorate')).toBeInTheDocument();
    expect(screen.getByText('Area is required')).toBeInTheDocument();
    expect(screen.getByText('Block is a number, e.g. 4')).toBeInTheDocument();
    expect(screen.getByText('Street is required')).toBeInTheDocument();
    expect(screen.getByText('House / building is required')).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(ORDERS_KEY) ?? '[]')).toEqual([]);

    const fields: Record<string, string> = {
      fullName: 'Bader Al Sabah',
      phone: '+965 9123 4567',
      email: 'bader@example.com',
      area: 'Salmiya',
      block: '4',
      street: 'Gulf Road',
      building: '12',
    };
    for (const [name, value] of Object.entries(fields)) {
      await userEvent.type(screen.getByTestId(`input-${name}`), value);
    }
    await userEvent.selectOptions(screen.getByTestId('select-governorate'), 'Hawalli');

    expect(screen.getByTestId('text-checkout-delivery')).toHaveTextContent('1.500 KWD');
    expect(screen.getByTestId('text-checkout-total')).toHaveTextContent('6.900 KWD');

    await userEvent.click(screen.getByTestId('radio-delivery-express'));
    expect(screen.getByTestId('text-checkout-delivery')).toHaveTextContent('3.500 KWD');
    expect(screen.getByTestId('text-checkout-total')).toHaveTextContent('8.900 KWD');

    await userEvent.click(screen.getByTestId('button-place-order'));
    expect(await screen.findByText('Please confirm you understand this is a demo')).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(ORDERS_KEY) ?? '[]')).toEqual([]);

    await userEvent.click(screen.getByTestId('checkbox-acknowledge'));
    await userEvent.click(screen.getByTestId('button-place-order'));

    expect(await screen.findByText('Demo order placed', {}, { timeout: 3_000 })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Shukran, Bader.' })).toBeInTheDocument();
    expect(screen.getByTestId('text-order-total')).toHaveTextContent('8.900 KWD');
    expect(screen.getByTestId('text-order-address')).toHaveTextContent('Salmiya, Hawalli');
    expect(screen.getByText(/no payment was taken and nothing will be delivered/i)).toBeInTheDocument();

    const savedOrders = JSON.parse(window.localStorage.getItem(ORDERS_KEY) ?? '[]');
    expect(savedOrders).toHaveLength(1);
    expect(savedOrders[0].delivery.phone).toBe('91234567');
    expect(savedOrders[0].deliveryFils).toBe(3_500);
    expect(JSON.parse(window.localStorage.getItem(CART_KEY) ?? '[]')).toEqual([]);
  });
});
