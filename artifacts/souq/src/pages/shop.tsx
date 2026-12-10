import { useMemo, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { SlidersHorizontal, X, PackageSearch } from 'lucide-react';
import { GENDERS } from '@/lib/catalog';
import { unitFils, toFils } from '@/lib/money';
import { cn } from '@/lib/utils';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductCard } from '@/components/product-card';
import { Reveal } from '@/components/reveal';
import { SearchAutocomplete } from '@/components/search-autocomplete';
import { useStore } from '@/context/store-context';

const SORTS = [
  { v: 'featured', l: 'Featured' },
  { v: 'popular', l: 'Most popular' },
  { v: 'new', l: 'Newest first' },
  { v: 'price-asc', l: 'Price: low to high' },
  { v: 'price-desc', l: 'Price: high to low' },
];

function Chip({ active, onClick, children, testId }: { active: boolean; onClick: () => void; children: React.ReactNode; testId: string }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} data-testid={testId}
      className={cn('rounded-full border px-3.5 py-2 text-sm transition-all duration-200 active:scale-95',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary/50')}>
      {children}
    </button>
  );
}

export default function Shop() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const [panel, setPanel] = useState(false);
  const { products, categories, brands } = useStore();

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const brand = params.get('brand') ?? '';
  const gender = params.get('gender') ?? '';
  const min = params.get('min') ?? '';
  const max = params.get('max') ?? '';
  const sort = params.get('sort') ?? 'featured';
  const offers = params.get('offers') === '1';

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k); else next.set(k, v);
    }
    const s = next.toString();
    navigate(s ? `/shop?${s}` : '/shop', { replace: true });
  };

  const minF = min !== '' && !Number.isNaN(Number(min)) ? toFils(Number(min)) : null;
  const maxF = max !== '' && !Number.isNaN(Number(max)) ? toFils(Number(max)) : null;
  const rangeInvalid = minF !== null && maxF !== null && minF > maxF;

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = products.filter((p) => {
      if (needle && !`${p.name} ${p.brand} ${p.category} ${p.description}`.toLowerCase().includes(needle)) return false;
      if (category && p.category !== category) return false;
      if (brand && p.brand !== brand) return false;
      if (gender && p.gender !== gender) return false;
      if (offers && !p.isOffer) return false;
      const f = unitFils(p);
      if (!rangeInvalid && minF !== null && f < minF) return false;
      if (!rangeInvalid && maxF !== null && f > maxF) return false;
      return true;
    });
    list = [...list];
    if (sort === 'popular') list.sort((a, b) => b.popularity - a.popularity);
    if (sort === 'new') list.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.popularity - a.popularity);
    if (sort === 'price-asc') list.sort((a, b) => unitFils(a) - unitFils(b));
    if (sort === 'price-desc') list.sort((a, b) => unitFils(b) - unitFils(a));
    return list;
  }, [products, q, category, brand, gender, offers, minF, maxF, rangeInvalid, sort]);

  const title = category || brand || (gender ? `For ${gender.toLowerCase()}` : offers ? 'On sale' : q ? `"${q}"` : 'The edit');
  usePageMeta(category || brand || 'Shop', `Browse ${title} at SOUQ. Filter by category, brand, gender and price in KWD.`);

  const activeCount = [q, category, brand, gender, min, max, offers ? '1' : ''].filter(Boolean).length;
  const clearAll = () => navigate(sort !== 'featured' ? `/shop?sort=${sort}` : '/shop', { replace: true });

  const filters = (
    <div className="space-y-8">
      <div>
        <label htmlFor="shop-q" className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Search</label>
        <div className="mt-3">
          <SearchAutocomplete
            variant="inline"
            inputId="shop-q"
            value={q}
            onChange={(val) => update({ q: val })}
            placeholder="Name, brand, category..."
            testIdPrefix="shop-search"
            onSubmitQuery={(val) => update({ q: val || null })}
            onSelectCategory={(cat) => update({ category: cat, q: null })}
            onSelectBrand={(b) => update({ brand: b, q: null })}
            onSelectProduct={(product) => navigate(`/product/${product.id}`)}
          />
        </div>
      </div>
      <fieldset>
        <legend className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Category</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((c) => <Chip key={c} active={category === c} onClick={() => update({ category: category === c ? null : c })} testId={`filter-category-${c}`}>{c}</Chip>)}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">For</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {GENDERS.map((g) => <Chip key={g} active={gender === g} onClick={() => update({ gender: gender === g ? null : g })} testId={`filter-gender-${g}`}>{g}</Chip>)}
        </div>
      </fieldset>
      <div>
        <label htmlFor="shop-brand" className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Brand</label>
        <select id="shop-brand" value={brand} onChange={(e) => update({ brand: e.target.value || null })} className="mt-3 h-11 w-full rounded-full border border-border bg-card px-4 text-sm outline-none focus:border-primary" data-testid="select-brand">
          <option value="">All brands</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>
      <fieldset>
        <legend className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Price, KWD</legend>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <input type="number" inputMode="decimal" min={0} step="0.001" aria-label="Minimum price in KWD" placeholder="Min" value={min} onChange={(e) => update({ min: e.target.value })} className="h-11 rounded-full border border-border bg-card px-4 font-num text-sm outline-none focus:border-primary" data-testid="input-min-price" />
          <input type="number" inputMode="decimal" min={0} step="0.001" aria-label="Maximum price in KWD" placeholder="Max" value={max} onChange={(e) => update({ max: e.target.value })} className="h-11 rounded-full border border-border bg-card px-4 font-num text-sm outline-none focus:border-primary" data-testid="input-max-price" />
        </div>
        {rangeInvalid && <p className="mt-2 text-xs text-destructive" role="alert">Minimum is above maximum, so the price filter is paused.</p>}
      </fieldset>
      <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm">
        Retailer sale items only
        <input type="checkbox" checked={offers} onChange={(e) => update({ offers: e.target.checked ? '1' : null })} className="h-4 w-4 accent-[#123D32]" data-testid="checkbox-offers" />
      </label>
      {activeCount > 0 && <button type="button" onClick={clearAll} className="text-sm text-primary underline underline-offset-4" data-testid="button-clear-filters">Clear all filters</button>}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-12 md:px-8 md:pt-16">
      <div className="rise flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">Catalogue &middot; <span className="font-num">{results.length}</span> of <span className="font-num">{products.length}</span></p>
          <h1 className="mt-3 font-display text-6xl leading-none md:text-8xl" data-testid="text-shop-title">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPanel((p) => !p)} aria-expanded={panel} className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm lg:hidden" data-testid="button-toggle-filters">
            <SlidersHorizontal className="h-4 w-4" /> Filters {activeCount > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-primary font-num text-[10px] text-primary-foreground">{activeCount}</span>}
          </button>
          <label htmlFor="shop-sort" className="sr-only">Sort</label>
          <select id="shop-sort" value={sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? null : e.target.value })} className="h-11 rounded-full border border-border bg-card px-4 text-sm outline-none focus:border-primary" data-testid="select-sort">
            {SORTS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
          </select>
        </div>
      </div>
      {sort === 'popular' || sort === 'new' ? <p className="mt-3 text-xs text-muted-foreground">Popularity and newness are SOUQ demo merchandising, not retailer sales data.</p> : null}

      {activeCount > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {[['q', q && `"${q}"`], ['category', category], ['brand', brand], ['gender', gender], ['min', min && `From ${min}`], ['max', max && `Up to ${max}`], ['offers', offers && 'On sale']].filter(([, v]) => v).map(([k, v]) => (
            <button key={String(k)} type="button" onClick={() => update({ [String(k)]: null })} className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs text-primary hover:bg-accent/40" data-testid={`button-remove-filter-${k}`}>
              {v} <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[260px_1fr] lg:gap-14">
        <aside className={cn('lg:block', panel ? 'block rounded-[1.5rem] border border-border bg-card p-5 rise' : 'hidden')} aria-label="Filters">
          <div className="lg:sticky lg:top-28">{filters}</div>
        </aside>
        <section aria-live="polite">
          {results.length === 0 ? (
            <div className="flex flex-col items-center rounded-[2rem] bg-secondary px-6 py-24 text-center rise">
              <PackageSearch className="h-10 w-10 text-primary" strokeWidth={1.3} />
              <h2 className="mt-5 font-display text-4xl">Nothing matches, yet.</h2>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">Our edit is deliberately small. Loosen a filter or two and something good will appear.</p>
              <button type="button" onClick={clearAll} className="mt-7 h-12 rounded-full bg-primary px-7 text-sm text-primary-foreground" data-testid="button-empty-clear">Clear filters</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6">
              {results.map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 60}><ProductCard product={p} /></Reveal>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
