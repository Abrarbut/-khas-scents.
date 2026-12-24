import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '@/test/render';

describe('sign-in page', () => {
  it('renders email, password and google options', () => {
    renderRoute('/sign-in');
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText(/password/i)).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });

  it('warns when supabase is not configured', () => {
    renderRoute('/sign-in');
    expect(screen.getByText(/sign-in is not configured/i)).toBeInTheDocument();
  });

  it('keeps the next parameter on the sign-up link', () => {
    renderRoute('/sign-in?next=/checkout');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
      'href',
      '/sign-up?next=%2Fcheckout',
    );
  });
});

describe('sign-up page', () => {
  it('renders the form and disables submission when auth is not configured', async () => {
    renderRoute('/sign-up');
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/full name/i), 'A');
    expect(screen.getByRole('button', { name: /create account/i })).toBeDisabled();
  });
});
