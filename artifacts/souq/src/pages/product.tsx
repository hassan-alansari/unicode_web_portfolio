import { useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { ArrowLeft, ArrowUpRight, Check, ShieldCheck, Truck, BadgeInfo } from 'lucide-react';
import { getProduct } from '@/lib/catalog';
import { DELIVERY, PRICES_CHECKED_LABEL, formatKWD, originalFils, unitFils } from '@/lib/money';
import { useStore } from '@/context/store-context';
import { useToast } from '@/hooks/use-toast';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductImage } from '@/components/product-image';
import { Price } from '@/components/price';
import { FavoriteButton } from '@/components/favorite-button';
import { CurationBadges } from '@/components/curation-badge';
import { QuantityStepper } from '@/components/quantity-stepper';
import { ProductCard } from '@/components/product-card';
import { EmptyState } from '@/components/empty-state';
import { cn } from '@/lib/utils';

function formatDate(s: string) {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { products } = useStore();
  const product = getProduct(products, id);
  const [, navigate] = useLocation();
  const { addToCart } = useStore();
  const { toast } = useToast();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  usePageMeta(product ? `${product.name}, ${product.brand}` : 'Product not found', product ? product.description.slice(0, 155) : 'This product is not in the SOUQ edit.', product?.image);

  if (!product) {
    return <EmptyState eyebrow="Not in the edit" title="We couldn't find that piece" body="It may have rotated out of the SOUQ selection." cta="Back to the shop" href="/shop" icon={<BadgeInfo className="h-10 w-10" strokeWidth={1.3} />} />;
  }

  const related = products.filter((p) => p.id !== product.id && (p.category === product.category || p.brand === product.brand)).slice(0, 4);
  const was = originalFils(product);
  const add = () => {
    addToCart(product.id, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
    toast({ title: `Added ${qty} to bag`, description: product.name });
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-8 md:px-8 md:pt-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
        <button type="button" onClick={() => (window.history.length > 1 ? window.history.back() : navigate('/shop'))} className="inline-flex items-center gap-1.5 hover:text-primary" data-testid="button-back">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <span aria-hidden>/</span>
        <Link href={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:text-primary" data-testid="link-breadcrumb-category">{product.category}</Link>
      </nav>

      <div className="mt-8 grid gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16">
        <div className="rise relative md:sticky md:top-28 md:self-start">
          <ProductImage src={product.image} alt={product.name} brand={product.brand} eager className="aspect-square rounded-[2rem] md:aspect-[5/6]" />
          <CurationBadges product={product} className="absolute left-5 top-5" />
          <p className="mt-3 text-xs text-muted-foreground">Product image from the retailer listing.</p>
        </div>

        <div className="rise" style={{ animationDelay: '120ms' }}>
          <Link href={`/shop?brand=${encodeURIComponent(product.brand)}`} className="text-[12px] uppercase tracking-[0.24em] text-primary/80 hover:text-primary" data-testid="link-product-brand">{product.brand}</Link>
          <h1 className="mt-3 font-display text-5xl leading-[1] md:text-6xl" data-testid="text-product-name">{product.name}</h1>
          <p className="mt-3 text-sm text-muted-foreground">{product.size} &middot; {product.gender} &middot; {product.category}</p>

          <div className="mt-8 rounded-[1.5rem] border border-border bg-card p-6">
            <Price product={product} size="lg" />
            {was !== null && (
              <p className="mt-1 text-xs text-muted-foreground">Retailer sale: save <span className="font-num">{formatKWD(was - unitFils(product))}</span> KWD vs. the retailer's original price.</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs" data-testid="status-price">
              <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium', product.priceStatus === 'verified' ? 'bg-primary/10 text-primary' : 'bg-accent/30 text-foreground')}>
                {product.priceStatus === 'verified' ? <ShieldCheck className="h-3.5 w-3.5" /> : <BadgeInfo className="h-3.5 w-3.5" />}
                {product.priceStatus === 'verified' ? 'Price verified on retailer listing' : 'Indicative price, not verified'}
              </span>
              <span className="text-muted-foreground">Checked {formatDate(product.priceCheckedAt)}. Prices may change.</span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <QuantityStepper value={qty} onChange={setQty} id={product.id} />
              <button type="button" onClick={add} className={cn('inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-7 text-sm font-medium transition-all duration-300 active:scale-[0.98]', added ? 'bg-accent text-foreground' : 'bg-primary text-primary-foreground hover:bg-primary/90')} data-testid="button-add-to-cart">
                {added ? <><Check className="h-4 w-4" /> In your bag</> : <>Add to bag &middot; <span className="font-num">{formatKWD(unitFils(product) * qty)}</span> KWD</>}
              </button>
              <FavoriteButton id={product.id} name={product.name} withLabel />
            </div>
            {added && <Link href="/cart" className="mt-3 inline-block text-sm text-primary underline underline-offset-4" data-testid="link-view-bag">View bag and check out</Link>}
          </div>

          <div className="mt-10">
            <h2 className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">About this piece</h2>
            <p className="mt-3 text-base leading-relaxed text-foreground/85" data-testid="text-description">{product.description}</p>
          </div>

          <dl className="mt-10 divide-y divide-border border-y border-border text-sm">
            {[
              ['Size', product.size],
              ['For', product.gender],
              ['Price status', product.priceStatus === 'verified' ? 'Verified' : 'Indicative'],
              ['Price checked', formatDate(product.priceCheckedAt)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-3.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>
            ))}
          </dl>

          <a href={product.sourceURL} target="_blank" rel="noopener noreferrer" className="group mt-6 flex items-center justify-between rounded-2xl bg-secondary px-5 py-4 text-sm hover:bg-accent/30" data-testid="link-source">
            <span>View retailer source listing</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>

          <div className="mt-6 flex gap-3 text-xs text-muted-foreground">
            <Truck className="h-4 w-4 shrink-0 text-primary" />
            <p>Standard {formatKWD(DELIVERY.standard.fils)} KWD (free over {formatKWD(DELIVERY.standard.freeOverFils)} KWD), express {formatKWD(DELIVERY.express.fils)} KWD. Demo store: nothing is charged or shipped. SOUQ has no brand affiliation. Prices checked {PRICES_CHECKED_LABEL}.</p>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-28">
          <h2 className="mb-8 font-display text-4xl md:text-5xl">You might also keep</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
