import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { Header } from './header';
import { Footer } from './footer';
import { useStore } from '@/context/store-context';

export function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { catalogState, catalogError } = useStore();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [location]);
  return (
    <div className="grain flex min-h-[100dvh] flex-col bg-background">
      <Header />
      {(catalogState === 'offline' || catalogState === 'error') && (
        <div className="border-b border-accent/50 bg-accent/15 px-5 py-2 text-center text-xs text-foreground" role="status" data-testid="status-catalog">
          {catalogState === 'offline'
            ? 'Supabase is not configured. Showing the bundled catalogue for local preview.'
            : `Could not refresh the catalogue from Supabase: ${catalogError}`}
        </div>
      )}
      <main id="main" className="flex-1" tabIndex={-1}>{children}</main>
      <Footer />
    </div>
  );
}
