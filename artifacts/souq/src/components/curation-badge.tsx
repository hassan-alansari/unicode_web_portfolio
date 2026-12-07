import { cn } from '@/lib/utils';
import type { Product } from '@/lib/catalog';

export function CurationBadges({ product, className }: { product: Product; className?: string }) {
  const tags: { label: string; tone: string; title: string }[] = [];
  if (product.isOffer) tags.push({ label: 'Retailer sale', tone: 'bg-accent text-foreground', title: 'Sale price observed at the retailer on 7 Dec 2026' });
  if (product.isNew) tags.push({ label: 'New to SOUQ', tone: 'bg-primary text-primary-foreground', title: 'SOUQ demo merchandising label, not a retailer claim' });
  if (!tags.length) return null;
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {tags.map((t) => (
        <span key={t.label} title={t.title} className={cn('rounded-full px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em]', t.tone)}>
          {t.label}
        </span>
      ))}
    </div>
  );
}
