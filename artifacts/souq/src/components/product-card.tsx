import { useState } from 'react';
import { Link } from 'wouter';
import { Check, Plus } from 'lucide-react';
import type { Product } from '@/lib/catalog';
import { cn } from '@/lib/utils';
import { useStore } from '@/context/store-context';
import { useToast } from '@/hooks/use-toast';
import { ProductImage } from './product-image';
import { Price } from './price';
import { FavoriteButton } from './favorite-button';
import { CurationBadges } from './curation-badge';

export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const { addToCart } = useStore();
  const { toast } = useToast();
  const [added, setAdded] = useState(false);
  const href = `/product/${product.id}`;
  return (
    <article className={cn('group', className)} data-testid={`card-product-${product.id}`}>
      <div className="relative overflow-hidden rounded-[1.5rem]">
        <Link href={href} tabIndex={-1} aria-hidden className="block" data-testid={`link-product-image-${product.id}`}>
          <ProductImage src={product.image} alt={product.name} brand={product.brand}
            className="aspect-[4/5]" imgClassName="group-hover:scale-[1.04] ease-out" />
        </Link>
        <CurationBadges product={product} className="pointer-events-none absolute left-3 top-3" />
        <FavoriteButton id={product.id} name={product.name} className="absolute right-3 top-3" />
        <button
          type="button"
          data-testid={`button-add-${product.id}`}
          aria-label={`Add ${product.name} to bag`}
          onClick={() => {
            addToCart(product.id);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1400);
            toast({ title: 'Added to bag', description: product.name });
          }}
          className={cn(
            'absolute bottom-3 right-3 flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-medium shadow-sm transition-all duration-300',
            'md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100',
            added ? 'bg-accent text-foreground md:translate-y-0 md:opacity-100' : 'bg-primary text-primary-foreground',
          )}
        >
          {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {added ? 'Added' : 'Add'}
        </button>
      </div>
      <Link href={href} className="mt-4 block rounded-lg px-1" data-testid={`link-product-${product.id}`}>
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{product.brand}</p>
        <h3 className="mt-1 min-h-[2.6em] text-[15px] leading-snug text-foreground line-clamp-2 transition-colors group-hover:text-primary">{product.name}</h3>
        <Price product={product} className="mt-2" />
      </Link>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="aspect-[4/5] animate-pulse rounded-[1.5rem] bg-muted" />
      <div className="mt-4 h-3 w-20 animate-pulse rounded bg-muted" />
      <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-muted" />
      <div className="mt-2 h-4 w-16 animate-pulse rounded bg-muted" />
    </div>
  );
}
