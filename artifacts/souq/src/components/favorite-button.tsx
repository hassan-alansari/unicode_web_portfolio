import { useState } from 'react';
import { Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/context/store-context';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';

export function FavoriteButton({ id, name, className, withLabel }: { id: string; name: string; className?: string; withLabel?: boolean }) {
  const { isFavorite, toggleFavorite, accountDataLoading } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const [burst, setBurst] = useState(0);
  const fav = isFavorite(id);
  const disabled = Boolean(user && accountDataLoading);
  return (
    <button
      type="button"
      aria-pressed={fav}
      aria-label={fav ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      disabled={disabled}
      data-testid={`button-favorite-${id}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void toggleFavorite(id).then((added) => {
          setBurst((b) => b + 1);
          toast({ title: added ? 'Saved to favourites' : 'Removed from favourites', description: name });
        }).catch((error: unknown) => {
          toast({ title: 'Could not update favourites', description: error instanceof Error ? error.message : 'Please try again.' });
        });
      }}
        className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full transition-colors',
        withLabel ? 'h-12 px-5 border border-border bg-card hover:border-primary/40 text-sm' : 'h-10 w-10 bg-background/85 backdrop-blur hover:bg-background',
          disabled && 'cursor-wait opacity-60',
        className,
      )}
    >
      <Heart key={burst} className={cn('h-[18px] w-[18px]', burst > 0 && 'pop', fav ? 'fill-primary text-primary' : 'text-foreground/70')} strokeWidth={1.6} />
      {withLabel && <span>{fav ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
