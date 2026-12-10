import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import App from '@/App';
import { seedProducts as products } from '@/lib/catalog';

function mountShop(search = '') {
  window.localStorage.clear();
  window.history.replaceState({}, '', `/shop${search}`);
  return render(createElement(App));
}

function productLinkHrefs() {
  return screen.queryAllByTestId(/^link-product-(?!image-)/).map((link) => link.getAttribute('href'));
}

function sortedHrefs(sort: string) {
  const sorted = [...products];
  if (sort === 'popular') sorted.sort((a, b) => b.popularity - a.popularity);
  if (sort === 'new') sorted.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.popularity - a.popularity);
  if (sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
  return sorted.map((product) => `/product/${product.id}`);
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('shop catalogue', () => {
  it('combines search, category, brand, gender, and inclusive price filters', () => {
    mountShop('?q=cerave&category=Skincare&brand=CeraVe&gender=Unisex&min=7&max=8');

    expect(screen.getByText('2', { selector: '.font-num' })).toBeInTheDocument();
    expect(productLinkHrefs()).toEqual([
      '/product/cerave-pm-lotion',
      '/product/cerave-hyaluronic-serum',
    ]);
  });

  it('applies featured, popularity, newness, and ascending or descending price sorts', async () => {
    mountShop();
    const sort = screen.getByTestId('select-sort');

    expect(productLinkHrefs()).toEqual(products.map((product) => `/product/${product.id}`));

    for (const sortValue of ['popular', 'new', 'price-asc', 'price-desc']) {
      await userEvent.selectOptions(sort, sortValue);
      expect(productLinkHrefs()).toEqual(sortedHrefs(sortValue));
    }
  });

  it('restores search, filters, sort, and matching products after returning from a product', async () => {
    const user = userEvent.setup();
    mountShop();

    await user.type(screen.getByTestId('input-search'), 'cerave');
    await user.click(screen.getByTestId('filter-category-Skincare'));
    await user.click(screen.getByTestId('filter-gender-Unisex'));
    await user.selectOptions(screen.getByTestId('select-brand'), 'CeraVe');
    await user.type(screen.getByTestId('input-min-price'), '7');
    await user.type(screen.getByTestId('input-max-price'), '8');
    await user.click(screen.getByTestId('checkbox-offers'));
    await user.selectOptions(screen.getByTestId('select-sort'), 'price-desc');

    const expectedProducts = [
      '/product/cerave-hyaluronic-serum',
      '/product/cerave-pm-lotion',
    ];
    expect(productLinkHrefs()).toEqual(expectedProducts);

    await user.click(screen.getByTestId('link-product-cerave-hyaluronic-serum'));
    expect(screen.getByTestId('text-product-name')).toHaveTextContent('Hydrating Hyaluronic Acid Serum');

    await user.click(screen.getByTestId('button-back'));

    await waitFor(() => {
      expect(screen.getByTestId('select-sort')).toHaveValue('price-desc');
      expect(screen.getByTestId('input-search')).toHaveValue('cerave');
      expect(screen.getByTestId('select-brand')).toHaveValue('CeraVe');
      expect(screen.getByTestId('input-min-price')).toHaveValue(7);
      expect(screen.getByTestId('input-max-price')).toHaveValue(8);
      expect(screen.getByTestId('checkbox-offers')).toBeChecked();
      expect(screen.getByTestId('filter-category-Skincare')).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('filter-gender-Unisex')).toHaveAttribute('aria-pressed', 'true');
      expect(productLinkHrefs()).toEqual(expectedProducts);
    });
  });

  it('shows an empty state when filters match no products and can clear them', async () => {
    mountShop('?q=not-a-real-product&category=Skincare');

    expect(screen.getByText('Nothing matches, yet.')).toBeInTheDocument();
    expect(productLinkHrefs()).toEqual([]);

    await userEvent.click(screen.getByTestId('button-empty-clear'));
    expect(productLinkHrefs()).toHaveLength(products.length);
  });

  it('renders a correct product detail link for every catalogue item', () => {
    mountShop();

    expect(products).toHaveLength(24);
    expect(productLinkHrefs()).toEqual(products.map((product) => `/product/${product.id}`));
  });

  it('resolves each of the 24 product detail links to the matching product', () => {
    expect(products).toHaveLength(24);

    for (const product of products) {
      cleanup();
      window.history.replaceState({}, '', `/product/${product.id}`);
      const detailPage = render(createElement(App));

      expect(screen.getByTestId('text-product-name')).toHaveTextContent(product.name);
      detailPage.unmount();
    }
  });
});
