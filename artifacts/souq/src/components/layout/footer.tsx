import { Link } from 'wouter';
import { slugify } from '@/lib/catalog';
import { useStore } from '@/context/store-context';
import { DELIVERY, formatKWD } from '@/lib/money';

export function Footer() {
  const { categories } = useStore();
  return (
    <footer className="mt-32 bg-primary text-primary-foreground">
      <div className="mx-auto max-w-[1400px] px-5 pt-20 pb-10 md:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="font-display text-7xl leading-none md:text-8xl">SOUQ</p>
            <p className="mt-5 max-w-sm text-sm text-primary-foreground/70">
              Twenty-four things worth owning, chosen for Kuwait. A demonstration store: browse, save and check out freely. Nothing is charged and nothing ships.
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-accent">Shop</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {categories.map((c) => (
                <li key={c}><Link href={`/shop?category=${encodeURIComponent(c)}`} className="text-primary-foreground/75 hover:text-primary-foreground" data-testid={`link-footer-${slugify(c)}`}>{c}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-accent">Your SOUQ</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/favorites" className="text-primary-foreground/75 hover:text-primary-foreground" data-testid="link-footer-favorites">Favourites</Link></li>
              <li><Link href="/cart" className="text-primary-foreground/75 hover:text-primary-foreground" data-testid="link-footer-cart">Bag</Link></li>
              <li><Link href="/checkout" className="text-primary-foreground/75 hover:text-primary-foreground" data-testid="link-footer-checkout">Checkout</Link></li>
              <li><Link href="/shop?sort=popular" className="text-primary-foreground/75 hover:text-primary-foreground" data-testid="link-footer-popular">Most loved</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-accent">Delivery, plainly</p>
            <ul className="mt-4 space-y-2.5 text-sm text-primary-foreground/75">
              <li>Standard: <span className="font-num">{formatKWD(DELIVERY.standard.fils)}</span> KWD, free over <span className="font-num">{formatKWD(DELIVERY.standard.freeOverFils)}</span> KWD</li>
              <li>Express: <span className="font-num">{formatKWD(DELIVERY.express.fils)}</span> KWD flat</li>
              <li>All six governorates</li>
            </ul>
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-3 border-t border-primary-foreground/15 pt-6 text-xs text-primary-foreground/55 md:flex-row md:justify-between">
          <p className="max-w-3xl">Product and retailer prices were checked on 7 Dec 2026 and may change. Each product links to its retailer source. SOUQ has no affiliation with any brand shown. Popularity and New labels are demo merchandising. Demo orders are not fulfilled.</p>
          <p>Demo only &middot; no payments &middot; no fulfilment</p>
        </div>
      </div>
    </footer>
  );
}
