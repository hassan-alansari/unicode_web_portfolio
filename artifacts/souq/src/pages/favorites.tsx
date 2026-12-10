import { Heart } from 'lucide-react';
import { useStore } from '@/context/store-context';
import { useToast } from '@/hooks/use-toast';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductCard } from '@/components/product-card';
import { EmptyState } from '@/components/empty-state';
import { useAuth } from '@/context/auth-context';

export default function Favorites() {
  usePageMeta('Favourites', 'The pieces you saved at SOUQ, kept on this device.');
  const { favorites, products, addToCart, toggleFavorite, accountDataLoading } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const items = favorites.map((id) => products.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);

  if (user && accountDataLoading) {
    return <div className="mx-auto max-w-3xl px-5 py-20 text-center text-sm text-muted-foreground" role="status">Loading your saved favourites…</div>;
  }
  if (!items.length) {
    return <EmptyState eyebrow="Favourites" title="Nothing saved yet" body="Tap the heart on anything that catches your eye. Sign in to sync saved pieces across devices." cta="Start browsing" href="/shop" icon={<Heart className="h-10 w-10" strokeWidth={1.3} />} />;
  }
  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-12 md:px-8 md:pt-16">
      <div className="rise flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">Saved &middot; <span className="font-num">{items.length}</span></p>
          <h1 className="mt-3 font-display text-6xl md:text-8xl">Favourites</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => { items.forEach((p) => addToCart(p.id)); toast({ title: 'All favourites added to bag', description: `${items.length} pieces` }); }} className="h-11 rounded-full bg-primary px-5 text-sm text-primary-foreground" data-testid="button-add-all">Add all to bag</button>
          <button type="button" onClick={() => { void Promise.all(items.map((p) => toggleFavorite(p.id))).then(() => toast({ title: 'Favourites cleared' })).catch((error: unknown) => toast({ title: 'Could not update favourites', description: error instanceof Error ? error.message : 'Please try again.' })); }} className="h-11 rounded-full border border-border px-5 text-sm hover:border-destructive hover:text-destructive" data-testid="button-clear-favorites">Clear</button>
        </div>
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
        {items.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  );
}
