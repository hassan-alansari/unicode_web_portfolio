import { useEffect, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Heart, LogOut, PackageCheck, UserRound } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { PasswordFeedback } from '@/components/auth/password-feedback';
import { PasswordInput } from '@/components/auth/password-input';
import { useAuth } from '@/context/auth-context';
import { useStore } from '@/context/store-context';
import { supabase } from '@/lib/supabase';
import { formatKWD } from '@/lib/money';
import { usePageMeta } from '@/hooks/use-page-meta';
import { isPasswordValid, passwordsMatch } from '@/lib/password-policy';

const schema = z.object({
  fullName: z.string().trim().max(80, 'Name is too long'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().optional(),
  confirmPassword: z.string().optional(),
});
type Fields = z.infer<typeof schema>;
type AuthMode = 'login' | 'signup' | 'forgot';

function displayName(user: NonNullable<ReturnType<typeof useAuth>['user']>) {
  const fullName = user.user_metadata.full_name;
  return typeof fullName === 'string' && fullName.trim() ? fullName.trim() : user.email?.split('@')[0] ?? 'Shopper';
}

function getConfirmationRedirect(nextPath: string) {
  const redirectUrl = new URL('/account', window.location.origin);
  if (nextPath !== '/account') redirectUrl.searchParams.set('next', nextPath);
  return redirectUrl.toString();
}

export default function Account() {
  const { user, loading, signOut } = useAuth();
  const { favorites, orders, accountDataLoading, accountDataError } = useStore();
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const nextPath = params.get('next');
  const safeNextPath = nextPath?.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/account';
  const requestedMode = params.get('mode');
  const initialMode: AuthMode = requestedMode === 'signup' ? 'signup' : requestedMode === 'forgot' ? 'forgot' : 'login';
  const passwordWasUpdated = params.get('password') === 'updated';
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [status, setStatus] = useState(passwordWasUpdated ? 'Your password was updated. Sign in with your new password.' : '');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [working, setWorking] = useState(false);
  usePageMeta(
    mode === 'forgot' ? 'Reset your password' : 'Your SOUQ account',
    mode === 'forgot' ? 'Request a secure password reset link for your SOUQ account.' : 'Sign in to save your SOUQ favourites and demo orders.',
  );

  const form = useForm<Fields>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const email = form.watch('email') ?? '';
  const fullName = form.watch('fullName') ?? '';
  const password = form.watch('password') ?? '';
  const confirmPassword = form.watch('confirmPassword') ?? '';
  const emailIsValid = z.string().email().safeParse(email.trim()).success;
  const passwordIsValid = isPasswordValid(password);
  const confirmationMatches = passwordsMatch(password, confirmPassword);
  const canSubmit =
    mode === 'signup'
      ? emailIsValid && passwordIsValid && confirmationMatches
      : mode === 'forgot'
        ? emailIsValid
        : emailIsValid && password.length > 0;

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setStatus('');
    setErrorMessage('');
    setConfirmationPending(false);
    form.clearErrors();
    if (nextMode !== 'signup') form.setValue('confirmPassword', '');
  };

  const onSubmit = form.handleSubmit(async (values) => {
    if (!supabase) {
      setErrorMessage('Supabase is not configured. Add the project URL and publishable key to Replit Secrets.');
      return;
    }
    const email = values.email.trim();
    const password = values.password ?? '';
    if (mode === 'signup' && values.fullName.trim().length < 2) {
      form.setError('fullName', { message: 'Enter your name' });
      return;
    }
    if (mode === 'signup' && !isPasswordValid(password)) {
      setErrorMessage('Meet every password requirement before creating your account.');
      return;
    }
    if (mode === 'signup' && !passwordsMatch(password, values.confirmPassword ?? '')) {
      form.setError('confirmPassword', { message: 'Passwords do not match' });
      return;
    }
    if (mode === 'login' && !password) {
      form.setError('password', { message: 'Enter your password' });
      return;
    }
    setWorking(true);
    setStatus('');
    setErrorMessage('');
    setConfirmationPending(false);
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('/reset-password', window.location.origin).toString(),
        });
        if (error) throw error;
        setStatus('If an account exists for this email, Supabase sent a password reset link. Check your inbox and spam folder.');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: values.fullName.trim() },
            emailRedirectTo: getConfirmationRedirect(safeNextPath),
          },
        });
        if (error) throw error;
        if (data.session) navigate(safeNextPath);
        else {
          setConfirmationPending(true);
          setStatus('We received your sign-up request. Check your inbox and spam folder for a confirmation link. You must confirm your email before signing in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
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
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: getConfirmationRedirect(safeNextPath) },
      });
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
        <h1 className="mt-3 font-display text-6xl leading-[0.95] md:text-8xl">
          {mode === 'signup' ? 'Join the edit.' : mode === 'forgot' ? 'A way back.' : 'Welcome back.'}
        </h1>
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {mode === 'signup'
            ? 'Create an account to keep your favourites and demonstration orders synced.'
            : mode === 'forgot'
              ? 'Enter your email and we’ll send a secure link to reset your password.'
              : 'Sign in to keep your favourites and demonstration orders synced to your account.'}
        </p>
      </div>
      <section className="rounded-[1.75rem] border border-border bg-card p-6 md:p-9">
        {mode === 'forgot' ? (
          <button
            type="button"
            onClick={() => changeMode('login')}
            className="mb-7 text-sm text-primary underline underline-offset-4"
            data-testid="button-back-to-sign-in"
          >
            Back to sign in
          </button>
        ) : (
          <div className="mb-7 flex gap-2 rounded-full bg-secondary p-1">
            {(['login', 'signup'] as const).map((option) => (
              <button key={option} type="button" onClick={() => changeMode(option)} className={`h-10 flex-1 rounded-full text-sm transition-colors ${mode === option ? 'bg-background shadow-sm' : 'text-muted-foreground'}`} data-testid={`button-mode-${option}`}>
                {option === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>
        )}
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
            {mode !== 'forgot' && (
              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      {...field}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      className={inputClass}
                      data-testid="input-account-password"
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )} />
            )}
            {mode === 'signup' && (
              <>
                <FormField control={form.control} name="confirmPassword" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs text-muted-foreground">Confirm password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        {...field}
                        visibilityLabel="confirm password"
                        autoComplete="new-password"
                        className={inputClass}
                        data-testid="input-account-confirm-password"
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )} />
                <PasswordFeedback password={password} confirmation={confirmPassword} />
              </>
            )}
            {mode === 'forgot' && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                For privacy, we’ll show the same confirmation whether or not the email is registered.
              </p>
            )}
            {errorMessage && <p role="alert" className="text-sm text-destructive" data-testid="text-account-error">{errorMessage}</p>}
            {status && <p role="status" className="text-sm text-primary" data-testid="text-account-status">{status}</p>}
            {confirmationPending && mode !== 'forgot' && (
              <button type="button" onClick={() => void resendConfirmation()} disabled={working} className="w-full py-2 text-sm font-medium text-primary underline underline-offset-4 disabled:opacity-60" data-testid="button-resend-confirmation">
                {working ? 'Sending confirmation email…' : 'Resend confirmation email'}
              </button>
            )}
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => changeMode('forgot')}
                className="w-full text-right text-sm text-primary underline underline-offset-4"
                data-testid="link-forgot-password"
              >
                Forgot password?
              </button>
            )}
            <button type="submit" disabled={working || !canSubmit} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-60" data-testid="button-account-submit">
              {working
                ? mode === 'signup' ? 'Creating account…' : mode === 'forgot' ? 'Sending reset link…' : 'Signing in…'
                : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </Form>
        <p className="mt-6 text-center text-xs text-muted-foreground">Demo store only. No payments are collected and orders are not fulfilled.</p>
      </section>
    </div>
  );
}
