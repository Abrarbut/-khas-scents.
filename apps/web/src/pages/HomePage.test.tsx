import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '@/test/render';

describe('storefront routing', () => {
  it('renders the homepage hero without login', () => {
    renderRoute('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/signature scent/i);
    expect(screen.getByRole('link', { name: /explore the collection/i })).toHaveAttribute(
      'href',
      '/shop',
    );
  });

  it('renders a not-found page for unknown paths', () => {
    renderRoute('/nope');
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });

  it('offers a skip link for keyboard users', () => {
    renderRoute('/');
    expect(screen.getByRole('link', { name: /skip to content/i })).toHaveAttribute('href', '#main');
  });

  it('shows a sign-in link to anonymous visitors', () => {
    renderRoute('/');
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/sign-in');
  });
});

describe('protected routes', () => {
  it('redirects anonymous visitors from /account to sign-in', async () => {
    const { router } = renderRoute('/account');
    await screen.findByRole('heading', { name: /welcome back/i });
    expect(router.state.location.pathname).toBe('/sign-in');
    expect(router.state.location.search).toBe('?next=%2Faccount');
  });
});
