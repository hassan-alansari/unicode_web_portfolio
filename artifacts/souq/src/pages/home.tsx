import { Link } from 'wouter';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { CATEGORY_NOTES, GENDERS, slugify, type Product } from '@/lib/catalog';
import { DELIVERY, formatKWD } from '@/lib/money';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductCard } from '@/components/product-card';
import { ProductImage } from '@/components/product-image';
import { SectionHeading } from '@/components/section-heading';
import { Reveal } from '@/components/reveal';
import { useStore } from '@/context/store-context';

const base = import.meta.env.BASE_URL;
const HERO = `${base}editorial/hero.jpg`;
const ARCH = `${base}editorial/arch.jpg`;

function Rail({ items }: { items: Product[] }) {
  if (!items.length) {
    return <p className="rounded-2xl bg-secondary p-8 text-sm text-muted-foreground">Nothing curated here yet. Browse the full catalogue instead.</p>;
  }
  return (
    <div className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 no-scrollbar md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0">
      {items.map((p, i) => (
        <Reveal key={p.id} delay={i * 80} className="w-[68vw] shrink-0 snap-start sm:w-[42vw] md:w-auto">
          <ProductCard product={p} />
        </Reveal>
      ))}
    </div>
  );
}

const GENDER_COPY: Record<string, string> = {
  Women: 'Lip, linen and long-wear fragrance.',
  Men: 'Grooming, oud and quiet tailoring.',
  Unisex: 'For whoever reaches for it first.',
};

export default function Home() {
  const { products, categories, brands } = useStore();
  usePageMeta('SOUQ', 'A curated Kuwait lifestyle store. Twenty-four beauty, fragrance and fashion pieces, chosen with care, with clear prices in KWD.', HERO);

  const best = [...products].sort((a, b) => b.popularity - a.popularity).slice(0, 4);
  const fresh = products.filter((p) => p.isNew).slice(0, 4);
  const offers = products.filter((p) => p.isOffer).slice(0, 4);
  const coverFor = (c: string) => [...products].filter((p) => p.category === c).sort((a, b) => b.popularity - a.popularity)[0];
  const genderCover = (g: string) => [...products].filter((p) => p.gender === g).sort((a, b) => b.popularity - a.popularity)[0];

  return (
    <div>
      {/* HERO */}
      <section className="mx-auto max-w-[1400px] px-5 pt-6 md:px-8 md:pt-10">
        <div className="relative overflow-hidden rounded-[2rem] bg-primary md:rounded-[2.5rem]">
          <img src={HERO} alt="" className="absolute inset-0 h-full w-full object-cover opacity-90 rise" style={{ animationDuration: '1.6s' }} />
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/70 to-transparent" />
          <div className="relative flex min-h-[78vh] flex-col justify-end p-7 md:min-h-[640px] md:justify-center md:p-16">
            <p className="rise text-[11px] uppercase tracking-[0.3em] text-accent" style={{ animationDelay: '150ms' }}>Edition 01 &middot; Kuwait</p>
            <h1 className="rise mt-5 max-w-2xl font-display text-[15vw] leading-[0.88] text-primary-foreground md:text-[8.5rem]" style={{ animationDelay: '250ms' }}>
              Fewer things, <em className="text-accent">better</em> chosen.
            </h1>
            <p className="rise mt-6 max-w-md text-base text-primary-foreground/80 md:text-lg" style={{ animationDelay: '400ms' }}>
              Beauty, fragrance and fashion from the brands Kuwait actually reaches for. Twenty-four pieces. No endless scrolling.
            </p>
            <div className="rise mt-9 flex flex-wrap gap-3" style={{ animationDelay: '550ms' }}>
              <Link href="/shop" className="group inline-flex h-13 items-center gap-2 rounded-full bg-accent px-7 py-4 text-sm font-medium text-foreground transition-transform hover:-translate-y-0.5" data-testid="link-hero-shop">
                Explore the edit <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/shop?sort=new" className="inline-flex items-center rounded-full border border-primary-foreground/30 px-7 py-4 text-sm text-primary-foreground transition-colors hover:bg-primary-foreground/10" data-testid="link-hero-new">
                What's new
              </Link>
            </div>
          </div>
          <span className="absolute bottom-4 right-5 text-[10px] uppercase tracking-[0.2em] text-primary-foreground/50">Editorial image</span>
        </div>
      </section>

      {/* BRAND MARQUEE */}
      {brands.length > 0 && (
        <section aria-label="Brands" className="mt-14 overflow-hidden border-y border-border py-5">
          <div className="marquee flex w-max gap-12 whitespace-nowrap">
            {[...brands, ...brands].map((b, i) => (
              <Link key={b + i} href={`/shop?brand=${encodeURIComponent(b)}`} tabIndex={i >= brands.length ? -1 : 0} className="font-display text-3xl text-foreground/40 transition-colors hover:text-primary" data-testid={`link-marquee-${slugify(b)}-${i}`}>
                {b}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* CATEGORIES */}
      <section className="mx-auto mt-28 max-w-[1400px] px-5 md:px-8">
        <Reveal>
          <SectionHeading eyebrow="Eight aisles" title={<>Wander by <em>category</em></>} note="The breadth of a big marketplace, edited down to three pieces per aisle." href="/shop" linkLabel="Full catalogue" />
        </Reveal>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {categories.map((c, i) => {
            const cover = coverFor(c);
            const count = products.filter((p) => p.category === c).length;
            return (
              <Reveal key={c} delay={(i % 4) * 70}>
                <Link href={`/shop?category=${encodeURIComponent(c)}`} className="group block" data-testid={`link-category-${slugify(c)}`}>
                  <div className={`relative overflow-hidden rounded-[1.5rem] ${i % 3 === 0 ? 'bg-secondary' : 'bg-[#F3EFE6]'}`}>
                    {cover ? (
                      <ProductImage src={cover.image} alt="" brand={cover.brand} className="aspect-square bg-transparent" imgClassName="group-hover:scale-105" />
                    ) : (
                      <div className="aspect-square lattice" />
                    )}
                    <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-background/90 opacity-0 transition-all duration-300 group-hover:opacity-100">
                      <ArrowUpRight className="h-4 w-4 text-primary" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between px-1">
                    <h3 className="font-display text-2xl md:text-3xl">{c}</h3>
                    <span className="font-num text-xs text-muted-foreground">{String(count).padStart(2, '0')}</span>
                  </div>
                  <p className="px-1 text-sm text-muted-foreground">{CATEGORY_NOTES[c] ?? 'Explore'}</p>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* BEST SELLERS */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <Reveal>
          <SectionHeading eyebrow="Best sellers" title="Most loved at SOUQ" note="Ranked by SOUQ demo merchandising scores, not retailer sales figures." href="/shop?sort=popular" />
        </Reveal>
        <Rail items={best} />
      </section>

      {/* GENDER */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <Reveal>
          <SectionHeading eyebrow="Shop for" title={<>Hers, his, <em>everyone's</em></>} />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {GENDERS.map((g, i) => {
            const cover = genderCover(g);
            return (
              <Reveal key={g} delay={i * 90}>
                <Link href={`/shop?gender=${g}`} className={`group relative flex h-[420px] flex-col justify-between overflow-hidden rounded-[2rem] p-7 ${i === 1 ? 'bg-primary text-primary-foreground' : i === 0 ? 'bg-secondary' : 'bg-accent/40'}`} data-testid={`link-gender-${g.toLowerCase()}`}>
                  <div className="relative z-10">
                    <h3 className="font-display text-6xl">{g}</h3>
                    <p className={`mt-2 text-sm ${i === 1 ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{GENDER_COPY[g]}</p>
                  </div>
                  {cover && (
                    <div className="absolute -bottom-6 -right-6 h-72 w-72 overflow-hidden rounded-full bg-background/90 transition-transform duration-700 group-hover:-translate-x-2 group-hover:-translate-y-2">
                      <ProductImage src={cover.image} alt="" brand={cover.brand} className="h-full w-full bg-transparent" />
                    </div>
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2 text-sm font-medium">Shop {g.toLowerCase()} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* EDITORIAL INTERLUDE */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem]">
              <img src={ARCH} alt="Editorial still life: ivory linen over a plaster arch" loading="lazy" className="aspect-[4/5] w-full object-cover" />
              <span className="absolute bottom-4 left-5 rounded-full bg-background/85 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Editorial image</span>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">How we choose</p>
            <p className="mt-5 font-display text-4xl leading-[1.1] md:text-6xl">
              "We left out the ninety-seven other moisturisers so you don't have to."
            </p>
            <ul className="mt-10 space-y-5 text-sm">
              {[
                ['01', 'Three per aisle', 'Every category is capped at three. If something new comes in, something leaves.'],
                ['02', 'Prices with receipts', 'Every product links to its retailer source and tells you if the price is verified or indicative.'],
                ['03', 'Made for here', 'Picked with Kuwaiti summers, long evenings and diwaniya season in mind.'],
              ].map(([n, t, d]) => (
                <li key={n} className="flex gap-5 border-t border-border pt-5">
                  <span className="font-num text-accent-foreground/60">{n}</span>
                  <div><p className="font-medium">{t}</p><p className="mt-1 text-muted-foreground">{d}</p></div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <Reveal>
          <SectionHeading eyebrow="New arrivals" title={<>Just <em>in</em></>} note="Recently added to the SOUQ edit. A demo merchandising label." href="/shop?sort=new" />
        </Reveal>
        <Rail items={fresh} />
      </section>

      {/* OFFERS */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <div className="rounded-[2rem] bg-secondary p-6 md:rounded-[2.5rem] md:p-12">
          <Reveal>
            <SectionHeading eyebrow="Special offers" title={<>On sale, <em>for real</em></>} note="Actual retailer sale prices observed on 7 Dec 2026. Original prices shown are the retailer's own and may change." href="/shop?offers=1" linkLabel="All offers" />
          </Reveal>
          <Rail items={offers} />
        </div>
      </section>

      {/* BRANDS INDEX */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <Reveal>
          <SectionHeading eyebrow="The houses" title="Shop by brand" />
        </Reveal>
        <div className="flex flex-wrap gap-2.5">
          {brands.map((b) => (
            <Link key={b} href={`/shop?brand=${encodeURIComponent(b)}`} className="rounded-full border border-border bg-card px-5 py-3 text-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:text-primary" data-testid={`link-brand-${slugify(b)}`}>
              {b}
            </Link>
          ))}
        </div>
      </section>

      {/* DELIVERY */}
      <section className="mx-auto mt-32 max-w-[1400px] px-5 md:px-8">
        <Reveal>
          <div className="grid gap-px overflow-hidden rounded-[2rem] border border-border bg-border md:grid-cols-3">
            {[
              ['Standard', `${formatKWD(DELIVERY.standard.fils)} KWD`, `Free over ${formatKWD(DELIVERY.standard.freeOverFils)} KWD. ${DELIVERY.standard.detail}.`],
              ['Express', `${formatKWD(DELIVERY.express.fils)} KWD`, `${DELIVERY.express.detail}.`],
              ['Demo checkout', '0.000 KWD charged', 'No card details, no payment, no shipment. Your order is saved on this device only.'],
            ].map(([t, v, d]) => (
              <div key={t} className="bg-background p-8">
                <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t}</p>
                <p className="mt-3 font-display text-4xl text-primary">{v}</p>
                <p className="mt-2 text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>
    </div>
  );
}
