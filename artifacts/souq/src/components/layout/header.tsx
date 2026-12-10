import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Heart, Menu, Search, ShoppingBag, X, ArrowRight, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/context/store-context';
import { useAuth } from '@/context/auth-context';
import { slugify } from '@/lib/catalog';
import { SearchAutocomplete } from '@/components/search-autocomplete';

const NAV = [
  { href: '/shop', label: 'Shop all' },
  { href: '/shop?gender=Women', label: 'Women' },
  { href: '/shop?gender=Men', label: 'Men' },
  { href: '/shop?sort=new', label: 'New' },
  { href: '/shop?offers=1', label: 'Offers' },
];

export function Header() {
  const [location, navigate] = useLocation();
  const { cartCount, favorites, lastAdded, categories } = useStore();
  const { user } = useAuth();
  const accountName = user?.user_metadata.full_name;
  const accountLabel = typeof accountName === 'string' && accountName.trim()
    ? accountName.trim()
    : user?.email?.split('@')[0] ?? 'Sign in';
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [bump, setBump] = useState(0);

  useEffect(() => { setOpen(false); setSearchOpen(false); }, [location]);
  useEffect(() => { if (lastAdded) setBump((b) => b + 1); }, [lastAdded]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setSearchOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQ('');
  };

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <div className="bg-primary text-primary-foreground/90 text-[11px] tracking-[0.16em] uppercase">
        <div className="mx-auto flex h-9 max-w-[1400px] items-center justify-center px-5 text-center">
          Demo store &middot; no payment, no fulfilment &middot; prices checked 7 Dec 2026, may change
        </div>
      </div>
      <header className={cn('sticky top-0 z-50 transition-all duration-500', scrolled ? 'bg-background/80 backdrop-blur-xl border-b border-border/70' : 'bg-background border-b border-transparent')}>
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-5 md:h-20 md:px-8">
          <button type="button" className="-ml-2 grid h-10 w-10 place-items-center rounded-full hover:bg-muted md:hidden" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} data-testid="button-menu">
            <Menu className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <Link href="/" className="flex items-baseline gap-2" data-testid="link-home" aria-label="SOUQ home">
            <span className="font-display text-[30px] leading-none tracking-tight text-primary md:text-[34px]">SOUQ</span>
            <span className="hidden text-[10px] uppercase tracking-[0.3em] text-accent-foreground/60 lg:inline">Kuwait</span>
          </Link>
          <nav className="ml-8 hidden items-center gap-1 md:flex" aria-label="Primary">
            {NAV.map((n) => (
              <Link key={n.label} href={n.href} className="rounded-full px-3.5 py-2 text-sm text-foreground/75 transition-colors hover:bg-secondary hover:text-primary" data-testid={`link-nav-${slugify(n.label)}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" className="grid h-10 w-10 place-items-center rounded-full hover:bg-muted" aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen((s) => !s)} data-testid="button-search">
              <Search className="h-[19px] w-[19px]" strokeWidth={1.6} />
            </button>
            <Link href="/favorites" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-muted" aria-label={`Favourites, ${favorites.length} saved`} data-testid="link-favorites">
              <Heart className="h-[19px] w-[19px]" strokeWidth={1.6} />
              {favorites.length > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent ring-2 ring-background" />}
            </Link>
            <Link href="/cart" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-muted" aria-label={`Bag, ${cartCount} items`} data-testid="link-cart">
              <ShoppingBag className="h-[19px] w-[19px]" strokeWidth={1.6} />
              {cartCount > 0 && (
                <span key={bump} className="pop absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 font-num text-[10px] text-primary-foreground" data-testid="text-cart-count">
                  {cartCount}
                </span>
              )}
            </Link>
            <Link href="/account" className="hidden max-w-36 items-center gap-2 rounded-full px-3 py-2 text-sm hover:bg-muted sm:flex" aria-label={user ? `Account, ${accountLabel}` : 'Sign in'} data-testid="link-account">
              <UserRound className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
              <span className="truncate">{accountLabel}</span>
            </Link>
          </div>
        </div>
        <div className={cn('grid transition-all duration-500 ease-out', searchOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
          <div className="overflow-hidden">
            <SearchAutocomplete
              variant="header"
              value={q}
              onChange={setQ}
              autoFocus={searchOpen}
              tabIndex={searchOpen ? 0 : -1}
              placeholder="Search fragrance, serum, mascara, a brand..."
              testIdPrefix="header-search"
              onSubmitQuery={(query) => {
                navigate(query ? `/shop?q=${encodeURIComponent(query)}` : '/shop');
                closeSearch();
              }}
              onSelectCategory={(cat) => {
                navigate(`/shop?category=${encodeURIComponent(cat)}`);
                closeSearch();
              }}
              onSelectBrand={(b) => {
                navigate(`/shop?brand=${encodeURIComponent(b)}`);
                closeSearch();
              }}
              onSelectProduct={(product) => {
                navigate(`/product/${product.id}`);
                closeSearch();
              }}
              onClose={() => setSearchOpen(false)}
            />
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      <div className={cn('fixed inset-0 z-[70] md:hidden', open ? 'pointer-events-auto' : 'pointer-events-none')} aria-hidden={!open}>
        <div className={cn('absolute inset-0 bg-foreground/30 backdrop-blur-sm transition-opacity duration-500', open ? 'opacity-100' : 'opacity-0')} onClick={() => setOpen(false)} />
        <div role="dialog" aria-modal="true" aria-label="Menu" className={cn('absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-background transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]', open ? 'translate-x-0' : '-translate-x-full')}>
          <div className="flex h-16 items-center justify-between px-5">
            <span className="font-display text-3xl text-primary">SOUQ</span>
            <button type="button" className="grid h-10 w-10 place-items-center rounded-full hover:bg-muted" aria-label="Close menu" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} data-testid="button-menu-close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-5 pb-8" aria-label="Mobile">
            <ul className="space-y-1">
              {NAV.map((n, i) => (
                <li key={n.label} style={{ transitionDelay: open ? `${120 + i * 50}ms` : '0ms' }} className={cn('transition-all duration-500', open ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0')}>
                  <Link href={n.href} tabIndex={open ? 0 : -1} className="flex items-center justify-between py-3 font-display text-4xl" data-testid={`link-mobile-${slugify(n.label)}`}>
                    {n.label}
                    <ArrowRight className="h-5 w-5 text-accent" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Categories</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {categories.map((c) => (
                <Link key={c} href={`/shop?category=${encodeURIComponent(c)}`} tabIndex={open ? 0 : -1} className="rounded-full border border-border px-4 py-2 text-sm hover:border-primary" data-testid={`link-mobile-cat-${slugify(c)}`}>
                  {c}
                </Link>
              ))}
            </div>
            <div className="mt-8 grid grid-cols-2 gap-2">
              <Link href="/favorites" tabIndex={open ? 0 : -1} className="rounded-2xl bg-secondary p-4 text-sm" data-testid="link-mobile-favorites">Favourites <span className="font-num text-muted-foreground">({favorites.length})</span></Link>
              <Link href="/cart" tabIndex={open ? 0 : -1} className="rounded-2xl bg-primary p-4 text-sm text-primary-foreground" data-testid="link-mobile-cart">Bag <span className="font-num opacity-70">({cartCount})</span></Link>
              <Link href="/account" tabIndex={open ? 0 : -1} className="col-span-2 rounded-2xl border border-border p-4 text-sm" data-testid="link-mobile-account">{user ? accountLabel : 'Sign in or create an account'}</Link>
            </div>
          </nav>
        </div>
      </div>
    </>
  );
}
