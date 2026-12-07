import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { Header } from './header';
import { Footer } from './footer';

export function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [location]);
  return (
    <div className="grain flex min-h-[100dvh] flex-col bg-background">
      <Header />
      <main id="main" className="flex-1" tabIndex={-1}>{children}</main>
      <Footer />
    </div>
  );
}
