import { useState } from 'react';
import { Link } from 'wouter';
import { ShoppingBag, X, ArrowRight } from 'lucide-react';
import { useStore } from '@/context/store-context';
import { DELIVERY, deliveryFils, formatKWD, unitFils } from '@/lib/money';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductImage } from '@/components/product-image';
import { QuantityStepper } from '@/components/quantity-stepper';
import { EmptyState } from '@/components/empty-state';
import { DemoNotice } from '@/components/demo-notice';
import { cn } from '@/lib/utils';

export default function Cart() {
  usePageMeta('Your bag', 'Review your SOUQ bag. Totals in KWD with transparent delivery pricing.');
  const { cartItems, subtotalFils, setQty, removeFromCart, cartCount } = useStore();
  const [leaving, setLeaving] = useState<string | null>(null);

  if (!cartItems.length) {
    return <EmptyState eyebrow="Your bag" title="Your bag is light" body="Which is not a bad thing. When you're ready, the edit is waiting." cta="Explore the edit" href="/shop" icon={<ShoppingBag className="h-10 w-10" strokeWidth={1.3} />} />;
  }
  const std = deliveryFils('standard', subtotalFils);
  const free = DELIVERY.standard.freeOverFils;
  const remaining = Math.max(0, free - subtotalFils);
  const progress = Math.min(100, (subtotalFils / free) * 100);

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-12 md:px-8 md:pt-16">
      <p className="rise text-[11px] uppercase tracking-[0.24em] text-primary/70"><span className="font-num">{cartCount}</span> {cartCount === 1 ? 'item' : 'items'}</p>
      <h1 className="rise mt-3 font-display text-6xl md:text-8xl">Your bag</h1>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_400px]">
        <ul className="divide-y divide-border border-y border-border">
          {cartItems.map(({ product, qty, lineFils }) => (
            <li key={product.id} className={cn('flex gap-4 py-6 transition-all duration-300 md:gap-6', leaving === product.id && 'translate-x-4 opacity-0')} data-testid={`row-cart-${product.id}`}>
              <Link href={`/product/${product.id}`} className="shrink-0" data-testid={`link-cart-item-${product.id}`}>
                <ProductImage src={product.image} alt={product.name} brand={product.brand} className="h-28 w-24 rounded-2xl md:h-36 md:w-32" />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{product.brand}</p>
                    <Link href={`/product/${product.id}`} className="mt-1 block font-medium hover:text-primary">{product.name}</Link>
                    <p className="mt-1 text-xs text-muted-foreground">{product.size} &middot; <span className="font-num">{formatKWD(unitFils(product))}</span> KWD each</p>
                  </div>
                  <button type="button" aria-label={`Remove ${product.name}`} onClick={() => { setLeaving(product.id); window.setTimeout(() => { removeFromCart(product.id); setLeaving(null); }, 280); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-muted" data-testid={`button-remove-${product.id}`}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-auto flex items-end justify-between pt-4">
                  <QuantityStepper value={qty} onChange={(v) => setQty(product.id, v)} id={product.id} />
                  <p className="font-num text-base" data-testid={`text-line-total-${product.id}`}>{formatKWD(lineFils)} <span className="text-xs text-muted-foreground">KWD</span></p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-[1.75rem] bg-secondary p-6 md:p-8">
            <h2 className="font-display text-3xl">Summary</h2>
            <div className="mt-5">
              <div className="h-1.5 overflow-hidden rounded-full bg-background">
                <div className="h-full origin-left rounded-full bg-primary transition-transform duration-700" style={{ transform: `scaleX(${progress / 100})` }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground" data-testid="text-free-delivery">
                {remaining > 0 ? <>Add <span className="font-num">{formatKWD(remaining)}</span> KWD for free standard delivery.</> : 'Standard delivery is on us.'}
              </p>
            </div>
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-num" data-testid="text-subtotal">{formatKWD(subtotalFils)} KWD</dd></div>
              <div className="flex justify-between"><dt>Standard delivery</dt><dd className="font-num">{std === 0 ? 'Free' : `${formatKWD(std)} KWD`}</dd></div>
              <div className="flex justify-between border-t border-border pt-4 text-base font-medium"><dt>Estimated total</dt><dd className="font-num" data-testid="text-total">{formatKWD(subtotalFils + std)} KWD</dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">Express ({formatKWD(DELIVERY.express.fils)} KWD) can be chosen at checkout.</p>
            <Link href="/checkout" className="group mt-6 flex h-13 items-center justify-center gap-2 rounded-full bg-primary py-4 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5" data-testid="link-checkout">
              Continue to delivery <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href="/shop" className="mt-3 block text-center text-sm text-primary underline-offset-4 hover:underline" data-testid="link-continue-shopping">Keep browsing</Link>
          </div>
          <DemoNotice className="mt-4">Demonstration store. No payment is taken and no order is fulfilled.</DemoNotice>
        </aside>
      </div>
    </div>
  );
}
