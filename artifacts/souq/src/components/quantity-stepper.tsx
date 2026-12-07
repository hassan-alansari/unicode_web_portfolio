import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MAX_QTY } from '@/context/store-context';

export function QuantityStepper({ value, onChange, min = 1, id, className }: {
  value: number; onChange: (v: number) => void; min?: number; id: string; className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center rounded-full border border-border bg-card', className)} role="group" aria-label="Quantity">
      <button type="button" className="h-10 w-10 grid place-items-center rounded-full hover:bg-muted disabled:opacity-30 transition-colors"
        onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity" data-testid={`button-decrease-${id}`}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-8 text-center font-num text-sm" aria-live="polite" data-testid={`text-qty-${id}`}>{value}</span>
      <button type="button" className="h-10 w-10 grid place-items-center rounded-full hover:bg-muted disabled:opacity-30 transition-colors"
        onClick={() => onChange(value + 1)} disabled={value >= MAX_QTY} aria-label="Increase quantity" data-testid={`button-increase-${id}`}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
