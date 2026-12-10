import { expect, test, type Locator, type Page } from '@playwright/test';

const PRODUCT_ID = 'sky-high-mascara';

async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function expectReadable(locator: Locator) {
  await expect(locator).toBeVisible();
  const measurements = await locator.evaluate((element) => {
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      fontSize: Number.parseFloat(style.fontSize),
      width: rect.width,
      height: rect.height,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    };
  });

  expect(measurements.fontSize).toBeGreaterThanOrEqual(11);
  expect(measurements.width).toBeGreaterThan(0);
  expect(measurements.height).toBeGreaterThan(0);
  expect(measurements.scrollWidth).toBeLessThanOrEqual(measurements.clientWidth);
}

test('cart, delivery, and confirmation stay usable at a phone width', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('souq.cart.v1', JSON.stringify([{ id: 'sky-high-mascara', qty: 1 }]));
  });

  await page.goto('/cart');
  await expectNoHorizontalOverflow(page);

  const quantity = page.getByTestId(`text-qty-${PRODUCT_ID}`);
  const increase = page.getByTestId(`button-increase-${PRODUCT_ID}`);
  const decrease = page.getByTestId(`button-decrease-${PRODUCT_ID}`);
  await expect(quantity).toHaveText('1');
  await expect(increase).toBeVisible();
  await expect(decrease).toBeVisible();
  await increase.tap();
  await expect(quantity).toHaveText('2');
  await expect(page.getByTestId('text-total')).toHaveText('12.300 KWD');

  const checkoutLink = page.getByTestId('link-checkout');
  await checkoutLink.scrollIntoViewIfNeeded();
  await expect(checkoutLink).toBeVisible();
  await checkoutLink.tap();
  await expect(page).toHaveURL(/\/checkout$/);
  await expectNoHorizontalOverflow(page);

  const placeOrder = page.getByTestId('button-place-order');
  await placeOrder.scrollIntoViewIfNeeded();
  await placeOrder.tap();

  for (const message of [
    'Full name is required',
    'Enter an 8-digit Kuwaiti number, e.g. 9xxx xxxx',
    'Enter a valid email',
    'Choose a governorate',
    'Area is required',
    'Block is a number, e.g. 4',
    'Street is required',
    'House / building is required',
  ]) {
    await expectReadable(page.getByText(message, { exact: true }));
  }
  await expectNoHorizontalOverflow(page);

  const checkoutTotal = page.getByTestId('text-checkout-total');
  await checkoutTotal.scrollIntoViewIfNeeded();
  await expectReadable(checkoutTotal);
  await expect(checkoutTotal).toHaveText('12.300 KWD');

  await page.getByTestId('input-fullName').fill('Bader Al Sabah');
  await page.getByTestId('input-phone').fill('+965 9123 4567');
  await page.getByTestId('input-email').fill('bader@example.com');
  await page.getByTestId('select-governorate').selectOption('Hawalli');
  await page.getByTestId('input-area').fill('Salmiya');
  await page.getByTestId('input-block').fill('4');
  await page.getByTestId('input-street').fill('Gulf Road');
  await page.getByTestId('input-building').fill('12');
  await page.getByTestId('checkbox-acknowledge').check();
  await expectNoHorizontalOverflow(page);

  await placeOrder.scrollIntoViewIfNeeded();
  await placeOrder.tap();
  await expect(page.getByText('Demo order placed')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByRole('heading', { name: 'Shukran, Bader.' })).toBeVisible();
  await expect(page.getByTestId('text-order-total')).toHaveText('12.300 KWD');
  await expectReadable(page.getByTestId('text-order-total'));
  await expect(page.getByTestId('text-order-address')).toContainText('Salmiya, Hawalli');
  await expectNoHorizontalOverflow(page);
});
