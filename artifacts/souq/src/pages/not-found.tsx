import { Compass } from 'lucide-react';
import { usePageMeta } from '@/hooks/use-page-meta';
import { EmptyState } from '@/components/empty-state';

export default function NotFound() {
  usePageMeta('Page not found', 'This page is not part of SOUQ.');
  return <EmptyState eyebrow="404" title="A quiet corner" body="Nothing lives at this address. The rest of SOUQ is just a step away." cta="Return to the edit" href="/" icon={<Compass className="h-10 w-10" strokeWidth={1.3} />} />;
}
