import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Lock, ShoppingBag } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useStore } from '@/context/store-context';
import { DELIVERY, deliveryFils, formatKWD, PRICES_CHECKED_LABEL, type DeliveryMethod } from '@/lib/money';
import { GOVERNORATES, normalizeKuwaitPhone } from '@/lib/kuwait';
import { usePageMeta } from '@/hooks/use-page-meta';
import { ProductImage } from '@/components/product-image';
import { EmptyState } from '@/components/empty-state';
import { DemoNotice } from '@/components/demo-notice';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';

const req = (label: string, max = 80) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const schema = z.object({
  fullName: req('Full name').min(3, 'Please enter your full name'),
  phone: z.string().trim().refine((v) => normalizeKuwaitPhone(v) !== null, 'Enter an 8-digit Kuwaiti number, e.g. 9xxx xxxx'),
  email: z.string().trim().email('Enter a valid email'),
  governorate: z.enum(GOVERNORATES, { message: 'Choose a governorate' }),
  area: req('Area', 60),
  block: z.string().trim().regex(/^\d{1,3}$/, 'Block is a number, e.g. 4'),
  street: req('Street', 60),
  avenue: z.string().trim().max(40).optional(),
  building: req('House / building', 30),
  floor: z.string().trim().max(10).optional(),
  apartment: z.string().trim().max(10).optional(),
  notes: z.string().trim().max(200, 'Keep notes under 200 characters').optional(),
  method: z.enum(['standard', 'express']),
  acknowledge: z.boolean().refine((v) => v === true, 'Please confirm you understand this is a demo'),
});
type Values = z.infer<typeof schema>;

const inputCls = 'h-12 w-full rounded-xl border border-input bg-card px-4 text-sm outline-none transition-colors focus:border-primary aria-[invalid=true]:border-destructive';

export default function Checkout() {
  usePageMeta('Checkout', 'Enter Kuwait delivery details for your SOUQ demo order. No payment is taken.');
  const { cartItems, subtotalFils, placeOrder } = useStore();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [placing, setPlacing] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      fullName: typeof user?.user_metadata.full_name === 'string' ? user.user_metadata.full_name : '', phone: '', email: user?.email ?? '', governorate: undefined as unknown as Values['governorate'], area: '', block: '', street: '',
      avenue: '', building: '', floor: '', apartment: '', notes: '', method: 'standard', acknowledge: false,
    },
  });
  const method = form.watch('method') as DeliveryMethod;

  if (!cartItems.length && !placing) {
    return <EmptyState eyebrow="Checkout" title="Nothing to check out" body="Your bag is empty. Add a piece or two and come back." cta="Go to the shop" href="/shop" icon={<ShoppingBag className="h-10 w-10" strokeWidth={1.3} />} />;
  }

  const del = deliveryFils(method, subtotalFils);
  const total = subtotalFils + del;

  const onSubmit = async (v: Values) => {
    setPlacing(true);
    try {
      const order = await placeOrder({
        fullName: v.fullName, phone: normalizeKuwaitPhone(v.phone) ?? v.phone, email: v.email, governorate: v.governorate,
        area: v.area, block: v.block, street: v.street, avenue: v.avenue || undefined, building: v.building,
        floor: v.floor || undefined, apartment: v.apartment || undefined, notes: v.notes || undefined, method: v.method,
      });
      navigate(`/order-confirmation/${order.id}`);
    } catch (error) {
      form.setError('root', { message: error instanceof Error ? error.message : 'The demo order could not be saved. Please try again.' });
      setPlacing(false);
    }
  };

  const field = (name: keyof Values, label: string, opts: { placeholder?: string; type?: string; inputMode?: 'tel' | 'email' | 'numeric' | 'text'; autoComplete?: string; optional?: boolean; className?: string } = {}) => (
    <FormField control={form.control} name={name} render={({ field: f }) => (
      <FormItem className={opts.className}>
        <FormLabel className="text-xs font-normal text-muted-foreground">{label}{opts.optional && <span className="ml-1 opacity-60">(optional)</span>}</FormLabel>
        <FormControl>
          <input {...f} value={(f.value as string) ?? ''} type={opts.type ?? 'text'} inputMode={opts.inputMode} autoComplete={opts.autoComplete} placeholder={opts.placeholder} className={inputCls} data-testid={`input-${String(name)}`} />
        </FormControl>
        <FormMessage className="text-xs" />
      </FormItem>
    )} />
  );

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-10 md:px-8 md:pt-14">
      <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary" data-testid="link-back-to-bag"><ArrowLeft className="h-4 w-4" /> Back to bag</Link>
      <h1 className="rise mt-4 font-display text-6xl md:text-8xl">Delivery</h1>
      <DemoNotice className="mt-6 max-w-3xl">
        <strong className="font-medium">Demo checkout, no charge.</strong> SOUQ is a demonstration store. We never ask for card details, nothing is charged, and no order is shipped. {user ? 'Your demo order is saved to your account.' : 'Your order is saved in this browser only; sign in to keep it with your account.'}
      </DemoNotice>
      {!user && <p className="mt-3 text-sm text-muted-foreground">Want this order on your account? <Link href="/account?next=%2Fcheckout" className="text-primary underline underline-offset-4" data-testid="link-checkout-sign-in">Sign in first</Link>.</p>}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]">
          <div className="space-y-12">
            <section>
              <h2 className="flex items-baseline gap-3 font-display text-3xl"><span className="font-num text-sm text-accent-foreground/50">01</span> Contact</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {field('fullName', 'Full name', { autoComplete: 'name', className: 'md:col-span-2' })}
                {field('phone', 'Mobile (Kuwait)', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+965 9xxx xxxx' })}
                {field('email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'email', placeholder: 'you@example.com' })}
              </div>
            </section>

            <section>
              <h2 className="flex items-baseline gap-3 font-display text-3xl"><span className="font-num text-sm text-accent-foreground/50">02</span> Address in Kuwait</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-6">
                <FormField control={form.control} name="governorate" render={({ field: f }) => (
                  <FormItem className="md:col-span-3">
                    <FormLabel className="text-xs font-normal text-muted-foreground">Governorate</FormLabel>
                    <FormControl>
                      <select {...f} value={f.value ?? ''} className={inputCls} data-testid="select-governorate">
                        <option value="" disabled>Select governorate</option>
                        {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )} />
                {field('area', 'Area', { placeholder: 'e.g. Salmiya', className: 'md:col-span-3' })}
                {field('block', 'Block', { inputMode: 'numeric', placeholder: '4', className: 'md:col-span-2' })}
                {field('street', 'Street', { placeholder: 'Street name or number', className: 'md:col-span-2' })}
                {field('avenue', 'Avenue (Jadda)', { optional: true, className: 'md:col-span-2' })}
                {field('building', 'House / building', { className: 'md:col-span-2' })}
                {field('floor', 'Floor', { optional: true, className: 'md:col-span-2' })}
                {field('apartment', 'Apartment', { optional: true, className: 'md:col-span-2' })}
                <FormField control={form.control} name="notes" render={({ field: f }) => (
                  <FormItem className="md:col-span-6">
                    <FormLabel className="text-xs font-normal text-muted-foreground">Delivery notes <span className="opacity-60">(optional)</span></FormLabel>
                    <FormControl>
                      <textarea {...f} value={f.value ?? ''} rows={3} placeholder="Gate code, landmark, best time to call" className={cn(inputCls, 'h-auto py-3')} data-testid="input-notes" />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )} />
              </div>
            </section>

            <section>
              <h2 className="flex items-baseline gap-3 font-display text-3xl"><span className="font-num text-sm text-accent-foreground/50">03</span> Delivery speed</h2>
              <div className="mt-5 grid gap-3 md:grid-cols-2" role="radiogroup" aria-label="Delivery method">
                {(['standard', 'express'] as const).map((m) => {
                  const d = DELIVERY[m];
                  const cost = deliveryFils(m, subtotalFils);
                  const active = method === m;
                  return (
                    <button key={m} type="button" role="radio" aria-checked={active} onClick={() => form.setValue('method', m)} data-testid={`radio-delivery-${m}`}
                      className={cn('rounded-2xl border p-5 text-left transition-all duration-200', active ? 'border-primary bg-primary/[0.04] ring-1 ring-primary' : 'border-border bg-card hover:border-primary/40')}>
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{d.label}</span>
                        <span className={cn('h-4 w-4 rounded-full border-2 transition-all', active ? 'border-[5px] border-primary' : 'border-input')} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{d.detail}</p>
                      <p className="mt-3 font-num text-sm">{cost === 0 ? 'Free' : `${formatKWD(cost)} KWD`}</p>
                      {m === 'standard' && <p className="mt-1 text-[11px] text-muted-foreground">{formatKWD(d.fils)} KWD, free on subtotals of {formatKWD(DELIVERY.standard.freeOverFils)} KWD or more</p>}
                    </button>
                  );
                })}
              </div>
            </section>

            <FormField control={form.control} name="acknowledge" render={({ field: f }) => (
              <FormItem>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-accent/60 bg-accent/10 p-5 text-sm">
                  <FormControl>
                    <input type="checkbox" checked={!!f.value} onChange={(e) => f.onChange(e.target.checked)} onBlur={f.onBlur} name={f.name} ref={f.ref} className="mt-0.5 h-4 w-4 accent-[#123D32]" data-testid="checkbox-acknowledge" />
                  </FormControl>
                  <span>I understand this is a demonstration order. No payment will be taken and nothing will be delivered.</span>
                </label>
                <FormMessage className="text-xs" />
              </FormItem>
            )} />
            {form.formState.errors.root?.message && <p role="alert" className="text-sm text-destructive" data-testid="text-order-error">{form.formState.errors.root.message}</p>}
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-[1.75rem] bg-secondary p-6 md:p-8">
              <h2 className="font-display text-3xl">Your order</h2>
              <ul className="mt-5 max-h-72 space-y-4 overflow-y-auto pr-1">
                {cartItems.map(({ product, qty, lineFils }) => (
                  <li key={product.id} className="flex items-center gap-3">
                    <div className="relative">
                      <ProductImage src={product.image} alt={product.name} brand={product.brand} className="h-16 w-14 rounded-xl" />
                      <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 font-num text-[10px] text-primary-foreground">{qty}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{product.brand}</p>
                    </div>
                    <p className="font-num text-sm">{formatKWD(lineFils)}</p>
                  </li>
                ))}
              </ul>
              <dl className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-num" data-testid="text-checkout-subtotal">{formatKWD(subtotalFils)} KWD</dd></div>
                <div className="flex justify-between"><dt>{DELIVERY[method].label}</dt><dd className="font-num" data-testid="text-checkout-delivery">{del === 0 ? 'Free' : `${formatKWD(del)} KWD`}</dd></div>
                <div className="flex justify-between border-t border-border pt-4 text-base font-medium"><dt>Total</dt><dd className="font-num" data-testid="text-checkout-total">{formatKWD(total)} KWD</dd></div>
                <div className="flex justify-between text-xs text-primary"><dt>Charged today (demo)</dt><dd className="font-num">0.000 KWD</dd></div>
              </dl>
              <button type="submit" disabled={placing} className="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-sm font-medium text-primary-foreground transition-all hover:-translate-y-0.5 disabled:opacity-70" data-testid="button-place-order">
                <Lock className="h-4 w-4" /> {placing ? 'Placing demo order...' : 'Place demo order'}
              </button>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">No card details collected. Prices checked {PRICES_CHECKED_LABEL}.</p>
            </div>
          </aside>
        </form>
      </Form>
    </div>
  );
}
