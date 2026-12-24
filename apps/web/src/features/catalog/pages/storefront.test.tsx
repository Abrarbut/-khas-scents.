import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCartStore } from '@/stores/cart';
import { mockApi, perfumeFixture } from '@/test/mock-api';
import { renderRoute } from '@/test/render';

const detail = perfumeFixture({
  description: 'A long story',
  topNotes: ['saffron'],
  middleNotes: ['rose'],
  baseNotes: ['oud'],
  occasion: null,
  longevity: '8 hours',
  projection: null,
  images: [],
  categories: [],
});

beforeEach(() => {
  useCartStore.getState().clear();
  mockApi({
    '/perfumes': (url) => ({
      body: {
        data: url.searchParams.get('category') === 'none' ? [] : [perfumeFixture()],
        meta: { page: 1, pageSize: 12, total: url.searchParams.get('category') === 'none' ? 0 : 1 },
      },
    }),
    '/perfumes/oud-noir': { data: detail },
    '/perfumes/oud-noir/related': { data: [] },
    '/categories': { data: [{ id: 'c1', name: 'Oud', slug: 'oud', description: null }] },
    '/sizes': { data: ['30.00', '40.00'] },
    '/settings': { data: { 'contact.whatsapp': '923001234567' } },
  });
});
afterEach(() => vi.restoreAllMocks());

describe('shop page', () => {
  it('lists perfumes from the api with price and sizes', async () => {
    renderRoute('/shop');
    const card = await screen.findByRole('article');
    expect(within(card).getByRole('heading', { name: 'Oud Noir' })).toBeInTheDocument();
    expect(within(card).getByText(/Rs\. 1,000/)).toBeInTheDocument();
    expect(within(card).getByText('30ml · 40ml')).toBeInTheDocument();
    expect(screen.getByText('1 perfume')).toBeInTheDocument();
  });

  it('writes filters to the url and shows an empty state', async () => {
    const { router } = renderRoute('/shop?category=none');
    expect(await screen.findByText(/no perfumes match/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('sends sort changes to the api', async () => {
    const { router } = renderRoute('/shop');
    await screen.findByRole('article');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /sort/i }), 'price_asc');
    expect(router.state.location.search).toBe('?sort=price_asc');
    await waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u).includes('sort=price_asc'))).toBe(
        true,
      ),
    );
  });
});

describe('product page', () => {
  it('shows notes and switches price when a custom size is chosen', async () => {
    renderRoute('/perfumes/oud-noir');
    expect(await screen.findByRole('heading', { level: 1, name: 'Oud Noir' })).toBeInTheDocument();
    expect(screen.getByText('saffron')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /40ml/i }));
    expect(screen.getByText('-17%')).toBeInTheDocument();
  });

  it('adds the selected size and quantity to the cart', async () => {
    renderRoute('/perfumes/oud-noir');
    await screen.findByRole('heading', { level: 1 });
    await userEvent.click(screen.getByRole('radio', { name: /40ml/i }));
    await userEvent.click(screen.getByRole('button', { name: /increase quantity/i }));
    await userEvent.click(screen.getByRole('button', { name: /add to cart/i }));
    expect(useCartStore.getState().lines).toEqual([
      expect.objectContaining({ variantId: 'v40', quantity: 2, unitPrice: '1250.00' }),
    ]);
    expect(screen.getByRole('link', { name: /cart, 2 items/i })).toBeInTheDocument();
  });

  it('caps quantity at the maximum order quantity', async () => {
    renderRoute('/perfumes/oud-noir');
    await screen.findByRole('heading', { level: 1 });
    await userEvent.click(screen.getByRole('radio', { name: /40ml/i }));
    const inc = screen.getByRole('button', { name: /increase quantity/i });
    await userEvent.click(inc);
    await userEvent.click(inc);
    expect(inc).toBeDisabled();
  });

  it('links to a product-specific whatsapp inquiry', async () => {
    renderRoute('/perfumes/oud-noir');
    const link = await screen.findByRole('link', { name: /ask about this perfume/i });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/923001234567\?text=.*Oud%20Noir/);
  });

  it('shows a friendly not-found page', async () => {
    renderRoute('/perfumes/missing');
    expect(await screen.findByRole('heading', { name: /perfume not found/i })).toBeInTheDocument();
  });
});
