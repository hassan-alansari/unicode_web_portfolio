import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { PasswordFeedback } from '@/components/auth/password-feedback';
import { PasswordInput } from '@/components/auth/password-input';
import { useAuth } from '@/context/auth-context';
import { usePageMeta } from '@/hooks/use-page-meta';
import { isPasswordValid, passwordsMatch } from '@/lib/password-policy';
import { supabase } from '@/lib/supabase';

export default function PasswordReset() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [working, setWorking] = useState(false);
  usePageMeta('Reset your password', 'Choose a new secure password for your SOUQ account.');

  const passwordsAreValid = isPasswordValid(password);
  const confirmationMatches = passwordsMatch(password, confirmation);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user || working) return;
    if (!passwordsAreValid) {
      setErrorMessage('Meet every password requirement before continuing.');
      return;
    }
    if (!confirmationMatches) {
      setErrorMessage('Make sure both password fields match.');
      return;
    }

    setWorking(true);
    setErrorMessage('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
      if (signOutError) {
        setErrorMessage('Your password changed, but this device could not be signed out. Sign out, then log in with your new password.');
        return;
      }

      navigate('/account?password=updated');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Your password could not be updated.');
    } finally {
      setWorking(false);
    }
  };

  const page = (content: ReactNode) => (
    <div className="mx-auto grid max-w-[1100px] gap-10 px-5 py-12 md:grid-cols-[0.9fr_1.1fr] md:px-8 md:py-20">
      <div className="flex flex-col justify-center">
        <p className="text-[11px] uppercase tracking-[0.24em] text-primary/70">Your SOUQ</p>
        <h1 className="mt-3 font-display text-6xl leading-[0.95] md:text-8xl">A fresh start.</h1>
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Choose a new password to get back to your SOUQ account.
        </p>
      </div>
      <section className="rounded-[1.75rem] border border-border bg-card p-6 md:p-9">
        {content}
      </section>
    </div>
  );

  if (loading) {
    return page(<p className="text-sm text-muted-foreground" role="status">Checking your secure reset link…</p>);
  }

  if (!supabase) {
    return page(
      <div className="space-y-4">
        <p className="text-sm text-destructive" role="alert">Supabase is not configured. Add the project URL and publishable key to the app environment.</p>
        <Link href="/account" className="text-sm text-primary underline underline-offset-4">Back to sign in</Link>
      </div>,
    );
  }

  if (!user) {
    return page(
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground" role="alert">
          This reset link is missing or expired. Request a new one to continue.
        </p>
        <Link href="/account?mode=forgot" className="inline-flex items-center gap-2 text-sm text-primary underline underline-offset-4" data-testid="link-request-new-reset">
          Request a new reset link <ArrowRight className="h-4 w-4" />
        </Link>
      </div>,
    );
  }

  const inputClass = 'h-12 w-full rounded-xl border border-input bg-card px-4 text-sm outline-none transition-colors focus:border-primary';

  return page(
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" data-testid="form-password-reset">
      <div className="space-y-2">
        <label htmlFor="reset-password" className="text-xs text-muted-foreground">New password</label>
        <PasswordInput
          id="reset-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrorMessage('');
          }}
          autoComplete="new-password"
          className={inputClass}
          data-testid="input-reset-password"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="reset-password-confirm" className="text-xs text-muted-foreground">Confirm new password</label>
        <PasswordInput
          id="reset-password-confirm"
          value={confirmation}
          onChange={(event) => {
            setConfirmation(event.target.value);
            setErrorMessage('');
          }}
          visibilityLabel="confirm password"
          autoComplete="new-password"
          className={inputClass}
          data-testid="input-reset-password-confirm"
        />
      </div>
      <PasswordFeedback password={password} confirmation={confirmation} />
      {errorMessage && <p role="alert" className="text-sm text-destructive" data-testid="text-reset-error">{errorMessage}</p>}
      <button
        type="submit"
        disabled={working || !passwordsAreValid || !confirmationMatches}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
        data-testid="button-reset-password"
      >
        {working ? 'Updating password…' : 'Update password'} <ArrowRight className="h-4 w-4" />
      </button>
    </form>,
  );
}
