import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { ArrowRight, Search, Tag, Sparkles, X } from 'lucide-react';
import { type Product } from '@/lib/catalog';
import { formatKWD, unitFils } from '@/lib/money';
import { cn } from '@/lib/utils';
import { ProductImage } from '@/components/product-image';
import { useStore } from '@/context/store-context';

export type SuggestionItem =
  | { kind: 'category'; value: string; count: number }
  | { kind: 'brand'; value: string; count: number }
  | { kind: 'product'; product: Product }
  | { kind: 'view-all'; query: string; total: number };

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const regex = new RegExp(`(${escapeRegExp(needle)})`, 'ig');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === needle.toLowerCase() ? (
          <mark
            key={i}
            className="rounded-sm bg-accent/45 px-0.5 text-foreground"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function scoreProduct(p: Product, needle: string): number {
  const name = p.name.toLowerCase();
  const brand = p.brand.toLowerCase();
  const cat = p.category.toLowerCase();
  const desc = p.description.toLowerCase();
  if (name.startsWith(needle)) return 100;
  if (brand.startsWith(needle)) return 90;
  if (name.includes(` ${needle}`)) return 80;
  if (name.includes(needle)) return 70;
  if (brand.includes(needle)) return 60;
  if (cat.includes(needle)) return 50;
  if (desc.includes(needle)) return 30;
  return 0;
}

export function useSearchSuggestions(query: string, maxProducts = 5) {
  const { products, categories, brands } = useStore();
  return useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return {
        matchedCategories: [] as { value: string; count: number }[],
        matchedBrands: [] as { value: string; count: number }[],
        matchedProducts: [] as Product[],
        totalProducts: 0,
        flatItems: [] as SuggestionItem[],
      };
    }

    const matchedCategories = categories
      .filter((c) => c.toLowerCase().includes(needle))
      .slice(0, 3)
      .map((c) => ({
        value: c,
        count: products.filter((p) => p.category === c).length,
      }));

    const matchedBrands = brands
      .filter((b) => b.toLowerCase().includes(needle))
      .slice(0, 3)
      .map((b) => ({
        value: b,
        count: products.filter((p) => p.brand === b).length,
      }));

    const scored = products
      .map((p) => ({ p, score: scoreProduct(p, needle) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.p.popularity - a.p.popularity);

    const matchedProducts = scored.slice(0, maxProducts).map((x) => x.p);
    const totalProducts = scored.length;

    const flatItems: SuggestionItem[] = [
      ...matchedCategories.map((c) => ({ kind: 'category' as const, ...c })),
      ...matchedBrands.map((b) => ({ kind: 'brand' as const, ...b })),
      ...matchedProducts.map((product) => ({ kind: 'product' as const, product })),
      ...(totalProducts > 0
        ? [{ kind: 'view-all' as const, query: query.trim(), total: totalProducts }]
        : []),
    ];

    return {
      matchedCategories,
      matchedBrands,
      matchedProducts,
      totalProducts,
      flatItems,
    };
  }, [products, categories, brands, query, maxProducts]);
}

interface SearchAutocompleteProps {
  variant: 'header' | 'inline';
  value: string;
  onChange: (value: string) => void;
  onSubmitQuery?: (query: string) => void;
  onSelectCategory?: (category: string) => void;
  onSelectBrand?: (brand: string) => void;
  onSelectProduct?: (product: Product) => void;
  onClose?: () => void;
  autoFocus?: boolean;
  inputId?: string;
  placeholder?: string;
  testIdPrefix?: string;
  tabIndex?: number;
}

export function SearchAutocomplete({
  variant,
  value,
  onChange,
  onSubmitQuery,
  onSelectCategory,
  onSelectBrand,
  onSelectProduct,
  onClose,
  autoFocus = false,
  inputId,
  placeholder = 'Search fragrance, serum, brand...',
  testIdPrefix = 'search',
  tabIndex = 0,
}: SearchAutocompleteProps) {
  const [, navigate] = useLocation();
  const { categories, brands } = useStore();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const isHeader = variant === 'header';
  const { matchedCategories, matchedBrands, matchedProducts, totalProducts, flatItems } =
    useSearchSuggestions(value, isHeader ? 6 : 5);

  const hasQuery = value.trim().length > 0;
  const showDropdown = focused && (hasQuery || isHeader);

  useEffect(() => {
    setActiveIndex(-1);
  }, [value]);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
      setFocused(true);
    }
  }, [autoFocus]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const chooseCategory = (cat: string) => {
    setFocused(false);
    if (onSelectCategory) {
      onSelectCategory(cat);
    } else {
      navigate(`/shop?category=${encodeURIComponent(cat)}`);
    }
    onClose?.();
  };

  const chooseBrand = (b: string) => {
    setFocused(false);
    if (onSelectBrand) {
      onSelectBrand(b);
    } else {
      navigate(`/shop?brand=${encodeURIComponent(b)}`);
    }
    onClose?.();
  };

  const chooseProduct = (product: Product) => {
    setFocused(false);
    if (onSelectProduct) {
      onSelectProduct(product);
    } else {
      navigate(`/product/${product.id}`);
    }
    onClose?.();
  };

  const submitAll = (q: string) => {
    setFocused(false);
    const trimmed = q.trim();
    if (onSubmitQuery) {
      onSubmitQuery(trimmed);
    } else {
      navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
    }
    onClose?.();
  };

  const handleSelectItem = (item: SuggestionItem) => {
    if (item.kind === 'category') chooseCategory(item.value);
    else if (item.kind === 'brand') chooseBrand(item.value);
    else if (item.kind === 'product') chooseProduct(item.product);
    else if (item.kind === 'view-all') submitAll(item.query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setFocused(false);
      onClose?.();
      return;
    }
    if (!hasQuery || flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocused(true);
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocused(true);
      setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatItems[activeIndex]) {
      e.preventDefault();
      handleSelectItem(flatItems[activeIndex]);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && flatItems[activeIndex]) {
      handleSelectItem(flatItems[activeIndex]);
    } else {
      submitAll(value);
    }
  };

  const getItemIndex = (predicate: (item: SuggestionItem) => boolean) =>
    flatItems.findIndex(predicate);

  const dropdownContent = (
    <div
      id={listboxId}
      role="listbox"
      aria-label="Search suggestions"
      data-testid={`${testIdPrefix}-suggestions`}
      className={cn(
        isHeader
          ? 'mt-2 border-t border-border/70 pt-4 pb-2'
          : 'absolute left-0 right-0 top-full z-40 mt-2 max-h-[26rem] overflow-y-auto rounded-[1.5rem] border border-border bg-card p-3 shadow-xl lg:right-auto lg:w-[340px]',
      )}
    >
      {!hasQuery ? (
        <div className="space-y-3 py-1">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            Popular categories
          </p>
          <div className="flex flex-wrap gap-2">
            {categories.slice(0, 6).map((c) => (
              <button
                key={c}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseCategory(c)}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-foreground transition-colors hover:border-primary hover:bg-secondary hover:text-primary"
                data-testid={`${testIdPrefix}-quick-category-${c}`}
              >
                {c}
              </button>
            ))}
          </div>
          <p className="pt-1 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            Featured brands
          </p>
          <div className="flex flex-wrap gap-2">
            {brands.slice(0, 6).map((b) => (
              <button
                key={b}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseBrand(b)}
                className="rounded-full bg-secondary px-3.5 py-1.5 text-xs text-primary transition-colors hover:bg-accent/35"
                data-testid={`${testIdPrefix}-quick-brand-${b}`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      ) : flatItems.length === 0 ? (
        <div className="py-5 text-center" data-testid={`${testIdPrefix}-no-results`}>
          <p className="font-display text-2xl text-foreground">
            No matches for &ldquo;{value.trim()}&rdquo;
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try searching for CeraVe, Versace, Olaplex, Mascara, or Skincare.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {['Skincare', 'Perfumes', 'Makeup', 'Haircare'].map((c) => (
              <button
                key={c}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseCategory(c)}
                className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:border-primary hover:text-primary"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className={cn(isHeader ? 'grid gap-6 md:grid-cols-[240px_1fr]' : 'space-y-4')}>
          {(matchedCategories.length > 0 || matchedBrands.length > 0) && (
            <div className="space-y-4">
              {matchedCategories.length > 0 && (
                <div>
                  <p className="px-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    Categories
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {matchedCategories.map((c) => {
                      const idx = getItemIndex(
                        (it) => it.kind === 'category' && it.value === c.value,
                      );
                      const isActive = idx === activeIndex;
                      return (
                        <button
                          key={c.value}
                          id={`${listboxId}-opt-${idx}`}
                          role="option"
                          aria-selected={isActive}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => chooseCategory(c.value)}
                          data-testid={`${testIdPrefix}-option-category-${c.value}`}
                          className={cn(
                            'flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                            isActive
                              ? 'bg-secondary text-primary'
                              : 'hover:bg-secondary/70',
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <Tag className="h-3.5 w-3.5 text-primary/70" />
                            <span>
                              <HighlightMatch text={c.value} query={value} />
                            </span>
                          </span>
                          <span className="font-num text-xs text-muted-foreground">
                            {c.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedBrands.length > 0 && (
                <div>
                  <p className="px-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    Brands
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {matchedBrands.map((b) => {
                      const idx = getItemIndex(
                        (it) => it.kind === 'brand' && it.value === b.value,
                      );
                      const isActive = idx === activeIndex;
                      return (
                        <button
                          key={b.value}
                          id={`${listboxId}-opt-${idx}`}
                          role="option"
                          aria-selected={isActive}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => chooseBrand(b.value)}
                          data-testid={`${testIdPrefix}-option-brand-${b.value}`}
                          className={cn(
                            'flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                            isActive
                              ? 'bg-secondary text-primary'
                              : 'hover:bg-secondary/70',
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <Sparkles className="h-3.5 w-3.5 text-accent-foreground/70" />
                            <span>
                              <HighlightMatch text={b.value} query={value} />
                            </span>
                          </span>
                          <span className="font-num text-xs text-muted-foreground">
                            {b.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={cn(isHeader && matchedCategories.length === 0 && matchedBrands.length === 0 && 'md:col-span-2')}>
            {matchedProducts.length > 0 && (
              <div>
                <p className="px-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Products &middot; <span className="font-num">{totalProducts}</span> found
                </p>
                <div className={cn('mt-1.5', isHeader ? 'grid gap-1.5 sm:grid-cols-2' : 'space-y-1')}>
                  {matchedProducts.map((product) => {
                    const idx = getItemIndex(
                      (it) => it.kind === 'product' && it.product.id === product.id,
                    );
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={product.id}
                        id={`${listboxId}-opt-${idx}`}
                        role="option"
                        aria-selected={isActive}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => chooseProduct(product)}
                        data-testid={`${testIdPrefix}-option-product-${product.id}`}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors',
                          isActive ? 'bg-secondary' : 'hover:bg-secondary/70',
                        )}
                      >
                        <ProductImage
                          src={product.image}
                          alt={product.name}
                          brand={product.brand}
                          className="h-12 w-12 shrink-0 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                            <HighlightMatch text={product.brand} query={value} /> &middot;{' '}
                            {product.category}
                          </p>
                          <p className="truncate text-sm font-medium text-foreground">
                            <HighlightMatch text={product.name} query={value} />
                          </p>
                          <p className="mt-0.5 font-num text-xs text-primary">
                            {formatKWD(unitFils(product))} KWD
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {totalProducts > 0 && (() => {
              const idx = getItemIndex((it) => it.kind === 'view-all');
              const isActive = idx === activeIndex;
              return (
                <button
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isActive}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => submitAll(value)}
                  data-testid={`${testIdPrefix}-option-view-all`}
                  className={cn(
                    'mt-2 flex w-full items-center justify-between rounded-xl border border-border/70 px-3.5 py-2.5 text-sm text-primary transition-colors',
                    isActive ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-secondary',
                  )}
                >
                  <span>
                    View all <span className="font-num">{totalProducts}</span> result
                    {totalProducts === 1 ? '' : 's'} for &ldquo;{value.trim()}&rdquo;
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );

  if (isHeader) {
    return (
      <div ref={containerRef} className="mx-auto max-w-[1400px] px-5 pb-5 md:px-8">
        <form onSubmit={handleFormSubmit} className="flex items-center gap-3" role="search">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.6} />
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
            }
            aria-label="Search products"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setFocused(true);
            }}
            onFocus={() => setFocused(true)}
            onKeyDown={handleKeyDown}
            tabIndex={tabIndex}
            placeholder={placeholder}
            className="h-12 flex-1 bg-transparent font-display text-2xl outline-none placeholder:text-muted-foreground/60 md:text-3xl"
            data-testid="input-header-search"
          />
          {hasQuery && (
            <button
              type="button"
              tabIndex={tabIndex}
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              data-testid="button-header-search-clear"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            tabIndex={tabIndex}
            className="h-10 rounded-full bg-primary px-5 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
            data-testid="button-search-submit"
          >
            Search
          </button>
        </form>
        {showDropdown && (
          <div className="max-h-[65vh] overflow-y-auto">{dropdownContent}</div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleFormSubmit} role="search">
        <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 transition-colors focus-within:border-primary">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
            }
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setFocused(true);
            }}
            onFocus={() => setFocused(true)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
            data-testid="input-search"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              data-testid="button-shop-search-clear"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>
      {showDropdown && dropdownContent}
    </div>
  );
}
