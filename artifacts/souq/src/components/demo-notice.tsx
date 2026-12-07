import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export function DemoNotice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex gap-3 rounded-2xl border border-accent/60 bg-accent/15 p-4 text-sm text-foreground/85', className)} role="note">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div>{children}</div>
    </div>
  );
}
