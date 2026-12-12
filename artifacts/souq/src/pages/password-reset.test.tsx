import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Router, useLocation } from 'wouter';
import PasswordReset from '@/pages/password-reset';

const mocks = vi.hoisted(() => ({
  updateUser: vi.fn(),
  signOut: vi.fn(),
  user: null as { id: string; email: string; user_metadata: Record<string, unknown> } | null,
  loading: false,
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      updateUser: mocks.updateUser,
      signOut: mocks.signOut,
    },
  },
}));
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({ user: mocks.user, loading: mocks.loading }),
}));

function CurrentLocation() {
  const [location] = useLocation();
  return <output data-testid="current-location">{location}</output>;
}

function mountPasswordReset() {
  window.history.replaceState({}, '', '/reset-password');
  return render(<Router><PasswordReset /><CurrentLocation /></Router>);
}

beforeEach(() => {
  mocks.user = { id: 'user-1', email: 'bader@example.com', user_metadata: {} };
  mocks.loading = false;
  mocks.updateUser.mockReset();
  mocks.signOut.mockReset();
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
});

describe('SOUQ password recovery', () => {
  it('requires a valid password and matching confirmation before updating', async () => {
    const user = userEvent.setup();
    mountPasswordReset();

    const submit = screen.getByTestId('button-reset-password');
    expect(submit).toBeDisabled();
    await user.type(screen.getByTestId('input-reset-password'), 'Password123!');
    expect(submit).toBeDisabled();
    await user.type(screen.getByTestId('input-reset-password-confirm'), 'Password123?');
    expect(submit).toBeDisabled();
    await user.clear(screen.getByTestId('input-reset-password-confirm'));
    await user.type(screen.getByTestId('input-reset-password-confirm'), 'Password123!');
    expect(submit).toBeEnabled();
  });

  it('updates the password, clears the recovery session, and returns to sign in', async () => {
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    mountPasswordReset();

    await user.type(screen.getByTestId('input-reset-password'), 'Password123!');
    await user.type(screen.getByTestId('input-reset-password-confirm'), 'Password123!');
    await user.click(screen.getByTestId('button-reset-password'));

    expect(mocks.updateUser).toHaveBeenCalledWith({ password: 'Password123!' });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(screen.getByTestId('current-location')).toHaveTextContent('/account');
    expect(window.location.search).toBe('?password=updated');
  });

  it('offers a new link when no recovery session is available', () => {
    mocks.user = null;
    mountPasswordReset();

    expect(screen.getByText('This reset link is missing or expired. Request a new one to continue.')).toBeInTheDocument();
    expect(screen.getByTestId('link-request-new-reset')).toHaveAttribute('href', '/account?mode=forgot');
  });

  it('shows Supabase errors without losing the recovery form', async () => {
    mocks.updateUser.mockResolvedValue({ error: new Error('Weak password') });
    const user = userEvent.setup();
    mountPasswordReset();

    await user.type(screen.getByTestId('input-reset-password'), 'Password123!');
    await user.type(screen.getByTestId('input-reset-password-confirm'), 'Password123!');
    await user.click(screen.getByTestId('button-reset-password'));

    expect(await screen.findByTestId('text-reset-error')).toHaveTextContent('Weak password');
    expect(screen.getByTestId('form-password-reset')).toBeInTheDocument();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
