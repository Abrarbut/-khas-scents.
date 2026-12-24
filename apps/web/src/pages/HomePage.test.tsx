import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, perfumeFixture } from '@/test/mock-api';
import { renderRoute } from '@/test/render';

afterEach(() => vi.restoreAllMocks());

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

describe('homepage sections', () => {
  it('shows shelves with products, categories and WhatsApp, hiding empty shelves', async () => {
    mockApi({
      '/perfumes': (url) =>
        url.searchParams.get('newArrival') === 'true'
          ? { body: { data: [], meta: { page: 1, pageSize: 4, total: 0 } } }
          : { body: { data: [perfumeFixture()], meta: { page: 1, pageSize: 4, total: 1 } } },
      '/categories': { data: [{ id: 'c1', name: 'Attar', slug: 'attar', description: null }] },
      '/settings': { data: { 'contact.whatsapp': '923001234567' } },
      '/testimonials': {
        data: [{ id: 't1', authorName: 'Ayesha', quote: 'Lovely and long lasting.', rating: 4 }],
      },
    });
    renderRoute('/');
    expect(await screen.findByRole('heading', { name: 'Featured' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Best sellers' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'New arrivals' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Attar' })).toHaveAttribute(
      'href',
      '/shop?category=attar',
    );
    expect(await screen.findByText(/lovely and long lasting/i)).toBeInTheDocument();
    expect(screen.getByLabelText('4 out of 5 stars')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /ask us on whatsapp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/923001234567'),
    );
  });
});
