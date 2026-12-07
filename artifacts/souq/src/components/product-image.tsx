import { useState } from 'react';
import { cn } from '@/lib/utils';

export function ProductImage({ src, alt, brand, className, imgClassName, eager }: {
  src: string; alt: string; brand: string; className?: string; imgClassName?: string; eager?: boolean;
}) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(src ? 'loading' : 'error');
  return (
    <div className={cn('relative overflow-hidden bg-[#F3EFE6]', className)}>
      {state === 'loading' && <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#F3EFE6] to-[#ECE5D6]" />}
      {state === 'error' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 lattice text-center p-4" role="img" aria-label={`${alt} — image unavailable`}>
          <span className="font-display text-3xl text-primary/80 leading-none">{brand.slice(0, 1)}</span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{brand}</span>
          <span className="text-[10px] text-muted-foreground/80">Image unavailable</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => setState('ok')}
          onError={() => setState('error')}
          className={cn(
            'absolute inset-0 h-full w-full object-contain p-[8%] mix-blend-multiply transition-all duration-700',
            state === 'ok' ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      )}
    </div>
  );
}
