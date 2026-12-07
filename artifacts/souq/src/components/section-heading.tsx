import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowRight } from 'lucide-react';

export function SectionHeading({ eyebrow, title, note, href, linkLabel }: {
  eyebrow: string; title: ReactNode; note?: string; href?: string; linkLabel?: string;
}) {
  return (
    <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-xl">
        <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">{eyebrow}</p>
        <h2 className="mt-3 font-display text-4xl leading-[1.02] md:text-6xl">{title}</h2>
        {note && <p className="mt-3 text-sm text-muted-foreground">{note}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-2 text-sm font-medium text-primary" data-testid={`link-section-${eyebrow.toLowerCase().replace(/\s+/g, '-')}`}>
          {linkLabel ?? 'View all'}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}
