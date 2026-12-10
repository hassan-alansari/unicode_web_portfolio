import { Link, useParams } from 'wouter';
import { Check, ReceiptText } from 'lucide-react';
import { useStore } from '@/context/store-context';
import { DELIVERY, formatKWD } from '@/lib/money';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductImage } from '@/components/product-image';
import { EmptyState } from '@/components/empty-state';
import { DemoNotice } from '@/components/demo-notice';
import { useAuth } from '@/context/auth-context';

export default function OrderConfirmation() {
  const { id } = useParams<{ id: string }>();
  const { getOrder, accountDataLoading } = useStore();
  const { loading: authLoading } = useAuth();
  const order = getOrder(id ?? '');
  usePageMeta(order ? `Order ${order.id}` : 'Order not found', 'Your SOUQ demo order summary. No payment was taken and nothing will be shipped.');

  if (authLoading || accountDataLoading) {
    return <div className="mx-auto max-w-3xl px-5 py-20 text-center text-sm text-muted-foreground" role="status">Loading your saved demo order…</div>;
  }
  if (!order) {
    return <EmptyState eyebrow="Order" title="We can't find that order" body="This saved demo order is not available on this device or account." cta="Back to the shop" href="/shop" icon={<ReceiptText className="h-10 w-10" strokeWidth={1.3} />} />;
  }
  const d = order.delivery;
  const placed = new Date(order.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="mx-auto max-w-4xl px-5 pt-14 md:px-8 md:pt-20">
      <div className="flex flex-col items-center text-center">
        <div className="rise grid h-20 w-20 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-9 w-9" strokeWidth={1.6} />
        </div>
        <p className="rise mt-8 text-[11px] uppercase tracking-[0.26em] text-primary/70" style={{ animationDelay: '120ms' }}>Demo order placed</p>
        <h1 className="rise mt-3 font-display text-5xl md:text-7xl" style={{ animationDelay: '200ms' }}>Shukran, {d.fullName.split(' ')[0]}.</h1>
        <p className="rise mt-4 text-muted-foreground" style={{ animationDelay: '280ms' }}>
          Order <span className="font-num text-foreground" data-testid="text-order-id">{order.id}</span> &middot; {placed}
        </p>
      </div>

      <DemoNotice className="mx-auto mt-10 max-w-2xl">
        This was a demonstration. <strong className="font-medium">No payment was taken and nothing will be delivered.</strong> This summary is saved to your SOUQ account or this device, depending on how you checked out.
      </DemoNotice>

      <div className="mt-12 grid gap-8 md:grid-cols-[1.3fr_1fr]">
        <section className="rounded-[1.75rem] border border-border bg-card p-6">
          <h2 className="font-display text-3xl">Items</h2>
          <ul className="mt-5 divide-y divide-border">
            {order.lines.map((l) => (
              <li key={l.id} className="flex items-center gap-4 py-4" data-testid={`row-order-${l.id}`}>
                <ProductImage src={l.image} alt={l.name} brand={l.brand} className="h-20 w-16 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{l.brand}</p>
                  <Link href={`/product/${l.id}`} className="block truncate text-sm hover:text-primary">{l.name}</Link>
                  <p className="text-xs text-muted-foreground"><span className="font-num">{l.qty}</span> &times; <span className="font-num">{formatKWD(l.unitFils)}</span> KWD</p>
                </div>
                <p className="font-num text-sm">{formatKWD(l.unitFils * l.qty)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-num">{formatKWD(order.subtotalFils)} KWD</dd></div>
            <div className="flex justify-between"><dt>{DELIVERY[d.method].label}</dt><dd className="font-num">{order.deliveryFils === 0 ? 'Free' : `${formatKWD(order.deliveryFils)} KWD`}</dd></div>
            <div className="flex justify-between pt-2 text-base font-medium"><dt>Total</dt><dd className="font-num" data-testid="text-order-total">{formatKWD(order.totalFils)} KWD</dd></div>
            <div className="flex justify-between text-xs text-primary"><dt>Charged</dt><dd className="font-num">0.000 KWD</dd></div>
          </dl>
        </section>
        <section className="rounded-[1.75rem] bg-secondary p-6">
          <h2 className="font-display text-3xl">Deliver to</h2>
          <address className="mt-5 space-y-1 text-sm not-italic leading-relaxed" data-testid="text-order-address">
            <p className="font-medium">{d.fullName}</p>
            <p>{d.area}, {d.governorate}</p>
            <p>Block {d.block}, Street {d.street}{d.avenue ? `, Avenue ${d.avenue}` : ''}</p>
            <p>Building {d.building}{d.floor ? `, Floor ${d.floor}` : ''}{d.apartment ? `, Apt ${d.apartment}` : ''}</p>
            <p className="pt-2 font-num">+965 {d.phone.slice(0, 4)} {d.phone.slice(4)}</p>
            <p>{d.email}</p>
            {d.notes && <p className="pt-2 text-muted-foreground">"{d.notes}"</p>}
          </address>
          <p className="mt-5 text-xs text-muted-foreground">{DELIVERY[d.method].label}: {DELIVERY[d.method].detail}. Shown for illustration only.</p>
        </section>
      </div>

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm text-primary-foreground" data-testid="link-keep-shopping">Keep browsing</Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-full border border-border px-7 text-sm hover:border-primary" data-testid="link-home-after-order">Back home</Link>
      </div>
    </div>
  );
}
