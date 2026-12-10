import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Router, useLocation } from 'wouter';
import Account from '@/pages/account';

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  resend: vi.fn(),
  signOut: vi.fn(),
  user: null as { email: string; user_metadata: { full_name: string } } | null,
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signUp: mocks.signUp,
      signInWithPassword: mocks.signIn,
      resend: mocks.resend,
      signOut: mocks.signOut,
    },
  },
}));
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({ user: mocks.user, loading: false, signOut: mocks.signOut }),
}));
vi.mock('@/context/store-context', () => ({
  useStore: () => ({ favorites: [], orders: [], accountDataError: null }),
}));

function mountAccount(search = '') {
  window.history.replaceState({}, '', `/account${search}`);
  return render(<Router><Account /><CurrentLocation /></Router>);
}

function CurrentLocation() {
  const [location] = useLocation();
  return <output data-testid="current-location">{location}</output>;
}

beforeEach(() => {
  mocks.user = null;
  mocks.signUp.mockReset();
  mocks.signIn.mockReset();
  mocks.resend.mockReset();
  mocks.signOut.mockReset();
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
});

describe('SOUQ account', () => {
  it('registers with a full name and reports email confirmation', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const user = userEvent.setup();
    mountAccount();

    await user.click(screen.getByTestId('button-mode-signup'));
    await user.type(screen.getByTestId('input-full-name'), 'Bader Al Sabah');
    await user.type(screen.getByTestId('input-account-email'), 'bader@example.com');
    await user.type(screen.getByTestId('input-account-password'), 'a-strong-password');
    await user.click(screen.getByTestId('button-account-submit'));

    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'bader@example.com',
      password: 'a-strong-password',
      options: { data: { full_name: 'Bader Al Sabah' } },
    });
    expect(await screen.findByTestId('text-account-status')).toHaveTextContent('Check your inbox and spam folder');
    expect(screen.getByTestId('button-resend-confirmation')).toBeInTheDocument();
  });

  it('offers a resend after Supabase rejects sign-in for an unconfirmed email', async () => {
    mocks.signIn.mockResolvedValue({ error: { code: 'email_not_confirmed', message: 'Email not confirmed' } });
    mocks.resend.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    mountAccount();

    await user.type(screen.getByTestId('input-account-email'), 'bader@example.com');
    await user.type(screen.getByTestId('input-account-password'), 'a-strong-password');
    await user.click(screen.getByTestId('button-account-submit'));
    expect(await screen.findByTestId('text-account-error')).toHaveTextContent('waiting for email confirmation');
    await user.click(screen.getByTestId('button-resend-confirmation'));

    expect(mocks.resend).toHaveBeenCalledWith({ type: 'signup', email: 'bader@example.com' });
    expect(await screen.findByTestId('text-account-status')).toHaveTextContent('Supabase sent a new link');
  });

  it('sends login credentials to Supabase and returns to the requested route', async () => {
    mocks.signIn.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    mountAccount('?next=%2Fcheckout');

    await user.type(screen.getByTestId('input-account-email'), 'bader@example.com');
    await user.type(screen.getByTestId('input-account-password'), 'a-strong-password');
    await user.click(screen.getByTestId('button-account-submit'));

    expect(mocks.signIn).toHaveBeenCalledWith({ email: 'bader@example.com', password: 'a-strong-password' });
    expect(screen.getByTestId('current-location')).toHaveTextContent('/checkout');
  });

  it('shows the signed-in name and signs out from the account screen', async () => {
    mocks.user = { email: 'bader@example.com', user_metadata: { full_name: 'Bader Al Sabah' } };
    mocks.signOut.mockResolvedValue(undefined);
    const user = userEvent.setup();
    mountAccount();

    expect(screen.getByTestId('text-account-name')).toHaveTextContent('Marhaba, Bader Al Sabah.');
    await user.click(screen.getByTestId('button-sign-out'));
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
});
