import { useEffect, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Heart, LogOut, PackageCheck, UserRound } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useAuth } from '@/context/auth-context';
import { useStore } from '@/context/store-context';
import { supabase } from '@/lib/supabase';
import { formatKWD } from '@/lib/money';
import { usePageMeta } from '@/hooks/use-page-meta';

const schema = z.object({
  fullName: z.string().trim().max(80, 'Name is too long'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
});
type Fields = z.infer<typeof schema>;

function displayName(user: NonNullable<ReturnType<typeof useAuth>['user']>) {
  const fullName = user.user_metadata.full_name;
  return typeof fullName === 'string' && fullName.trim() ? fullName.trim() : user.email?.split('@')[0] ?? 'Shopper';
}

export default function Account() {
  const { user, loading, signOut } = useAuth();
  const { favorites, orders, accountDataLoading, accountDataError } = useStore();
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const nextPath = params.get('next');
  const safeNextPath = nextPath?.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/account';
  const isSignup = params.get('mode') === 'signup';
  const [mode, setMode] = useState<'login' | 'signup'>(isSignup ? 'signup' : 'login');
  const [status, setStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [working, setWorking] = useState(false);
  usePageMeta('Your SOUQ account', 'Sign in to save your SOUQ favourites and demo orders.');

  const form = useForm<Fields>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { fullName: '', email: '', password: '' },
  });

  useEffect(() => {
    if (isSignup) setMode('signup');
  }, [isSignup]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (!supabase) {
      setErrorMessage('Supabase is not configured. Add the project URL and publishable key to Replit Secrets.');
      return;
    }
    setWorking(true);
    setStatus('');
    setErrorMessage('');
    setConfirmationPending(false);
    try {
      if (mode === 'signup') {
        if (values.fullName.trim().length < 2) {
          form.setError('fullName', { message: 'Enter your name' });
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: { data: { full_name: values.fullName.trim() } },
        });
        if (error) throw error;
        if (data.session) navigate(safeNextPath);
        else {
          setConfirmationPending(true);
          setStatus('We received your sign-up request. Check your inbox and spam folder for a confirmation link. You must confirm your email before signing in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email.trim(),
          password: values.password,
        });
        if (error) {
          const isUnconfirmed = error.code === 'email_not_confirmed' || error.message.toLowerCase().includes('email not confirmed');
          if (isUnconfirmed) {
            setConfirmationPending(true);
            setErrorMessage('This account is waiting for email confirmation. Check your inbox and spam folder, or request a new confirmation email below.');
            return;
          }
          throw error;
        }
        navigate(safeNextPath);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The account request could not be completed.');
    } finally {
      setWorking(false);
    }
  });

  const resendConfirmation = async () => {
    const email = form.getValues('email').trim();
    if (!z.string().email().safeParse(email).success) {
      setErrorMessage('Enter a valid email address first.');
      return;
    }
    if (!supabase) {
      setErrorMessage('Supabase is not configured. Add the project URL and publishable key to Replit Secrets.');
      return;
    }
    setWorking(true);
    setStatus('');
    setErrorMessage('');
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email });
      if (error) throw error;
      setStatus('If this address has a pending confirmation, Supabase sent a new link. Check your inbox and spam folder before signing in.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The confirmation email could not be resent.');
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-3xl px-5 py-20 text-center text-sm text-muted-foreground" role="status">Checking your SOUQ account…</div>;
  }

  if (user) {
    const name = displayName(user);
    const signOutAndReturn = async () => {
      setWorking(true);
      setErrorMessage('');
      try {
        await signOut();
        navigate('/');
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Could not sign out.');
      } finally {
        setWorking(false);
      }
    };

    return (
      <div className="mx-auto max-w-4xl px-5 pt-14 md:px-8 md:pt-20">
        <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">Your SOUQ</p>
        <h1 className="mt-3 font-display text-6xl md:text-8xl" data-testid="text-account-name">Marhaba, {name}.</h1>
        <p className="mt-3 text-sm text-muted-foreground">{user.email}</p>

        {accountDataError && <p role="alert" className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">{accountDataError}</p>}

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <Link href="/favorites" className="flex items-center justify-between rounded-2xl bg-secondary p-6" data-testid="link-account-favorites">
            <span className="flex items-center gap-3"><Heart className="h-5 w-5 text-primary" /> Favourites <span className="font-num text-muted-foreground">{favorites.length}</span></span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-3 rounded-2xl bg-secondary p-6 text-sm">
            <UserRound className="h-5 w-5 text-primary" /> Account data is private to your sign-in.
          </div>
        </div>

        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">Saved to your account</p>
              <h2 className="mt-2 font-display text-4xl">Demo orders</h2>
            </div>
            <span className="font-num text-sm text-muted-foreground">{orders.length}</span>
          </div>
          {accountDataLoading ? (
            <p className="mt-4 text-sm text-muted-foreground" role="status">Loading your saved orders…</p>
          ) : orders.length ? (
            <ul className="mt-5 divide-y divide-border border-y border-border">
              {orders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <Link href={`/order-confirmation/${order.id}`} className="flex items-center gap-3 text-sm hover:text-primary" data-testid={`link-account-order-${order.id}`}>
                    <PackageCheck className="h-4 w-4" /> Order {order.id}
                  </Link>
                  <span className="font-num text-sm">{formatKWD(order.totalFils)} KWD</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-border p-5 text-sm text-muted-foreground">Orders you place while signed in will appear here. Demo checkout never charges or ships.</p>
          )}
        </section>

        {errorMessage && <p role="alert" className="mt-6 text-sm text-destructive">{errorMessage}</p>}
        <button type="button" onClick={() => void signOutAndReturn()} disabled={working} className="mt-10 inline-flex h-11 items-center gap-2 rounded-full border border-border px-5 text-sm hover:border-primary disabled:opacity-60" data-testid="button-sign-out">
          <LogOut className="h-4 w-4" /> {working ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    );
  }

  const inputClass = 'h-12 w-full rounded-xl border border-input bg-card px-4 text-sm outline-none transition-colors focus:border-primary';
  return (
    <div className="mx-auto grid max-w-[1100px] gap-10 px-5 py-12 md:grid-cols-[0.9fr_1.1fr] md:px-8 md:py-20">
      <div className="flex flex-col justify-center">
        <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">Your SOUQ</p>
        <h1 className="mt-3 font-display text-6xl leading-[0.95] md:text-8xl">{mode === 'signup' ? 'Join the edit.' : 'Welcome back.'}</h1>
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">Sign in to keep your favourites and demonstration orders synced to your account.</p>
      </div>
      <section className="rounded-[1.75rem] border border-border bg-card p-6 md:p-9">
        <div className="mb-7 flex gap-2 rounded-full bg-secondary p-1">
          {(['login', 'signup'] as const).map((option) => (
            <button key={option} type="button" onClick={() => { setMode(option); setStatus(''); setErrorMessage(''); setConfirmationPending(false); }} className={`h-10 flex-1 rounded-full text-sm ${mode === option ? 'bg-background shadow-sm' : 'text-muted-foreground'}`} data-testid={`button-mode-${option}`}>
              {option === 'login' ? 'Sign in' : 'Create account'}
            </button>
          ))}
        </div>
        <Form {...form}>
          <form onSubmit={onSubmit} noValidate className="space-y-5">
            {mode === 'signup' && (
              <FormField control={form.control} name="fullName" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Full name</FormLabel>
                  <FormControl><input {...field} autoComplete="name" className={inputClass} data-testid="input-full-name" /></FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )} />
            )}
            <FormField control={form.control} name="email" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs text-muted-foreground">Email</FormLabel>
                <FormControl><input {...field} type="email" autoComplete="email" className={inputClass} data-testid="input-account-email" /></FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )} />
            <FormField control={form.control} name="password" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs text-muted-foreground">Password</FormLabel>
                <FormControl><input {...field} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className={inputClass} data-testid="input-account-password" /></FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )} />
            {errorMessage && <p role="alert" className="text-sm text-destructive" data-testid="text-account-error">{errorMessage}</p>}
            {status && <p role="status" className="text-sm text-primary" data-testid="text-account-status">{status}</p>}
            {confirmationPending && (
              <button type="button" onClick={() => void resendConfirmation()} disabled={working} className="w-full py-2 text-sm font-medium text-primary underline underline-offset-4 disabled:opacity-60" data-testid="button-resend-confirmation">
                {working ? 'Sending confirmation email…' : 'Resend confirmation email'}
              </button>
            )}
            <button type="submit" disabled={working} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60" data-testid="button-account-submit">
              {working ? (mode === 'signup' ? 'Creating account…' : 'Signing in…') : mode === 'signup' ? 'Create account' : 'Sign in'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </Form>
        <p className="mt-6 text-center text-xs text-muted-foreground">Demo store only. No payments are collected and orders are not fulfilled.</p>
      </section>
    </div>
  );
}
