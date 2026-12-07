import type { ReactNode } from 'react';
import { Link } from 'wouter';

export function EmptyState({ eyebrow, title, body, cta, href, icon }: {
  eyebrow: string; title: string; body: string; cta: string; href: string; icon: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center rise">
      <div className="relative mb-8 grid h-28 w-28 place-items-center rounded-full bg-secondary">
        <div className="absolute inset-2 rounded-full border border-dashed border-accent" />
        <div className="text-primary">{icon}</div>
      </div>
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{eyebrow}</p>
      <h2 className="mt-3 font-display text-4xl text-foreground">{title}</h2>
      <p className="mt-3 text-muted-foreground">{body}</p>
      <Link href={href} className="mt-8 inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5" data-testid="link-empty-cta">
        {cta}
      </Link>
    </div>
  );
}
