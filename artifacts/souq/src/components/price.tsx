import { cn } from '@/lib/utils';
import type { Product } from '@/lib/catalog';
import { formatKWD, originalFils, unitFils } from '@/lib/money';

export function Price({ product, className, size = 'md' }: { product: Product; className?: string; size?: 'md' | 'lg' }) {
  const now = unitFils(product);
  const was = originalFils(product);
  return (
    <div className={cn('flex items-baseline gap-2', className)} data-testid={`text-price-${product.id}`}>
      <span className={cn('font-num font-medium text-foreground', size === 'lg' ? 'text-2xl' : 'text-sm')}>
        {formatKWD(now)} <span className="text-[0.7em] text-muted-foreground">KWD</span>
      </span>
      {was !== null && (
        <span className={cn('font-num text-muted-foreground line-through', size === 'lg' ? 'text-base' : 'text-xs')}>
          <span className="sr-only">was </span>{formatKWD(was)}
        </span>
      )}
    </div>
  );
}
