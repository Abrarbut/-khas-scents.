import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCartStore } from '@/stores/cart';
import { mockApi } from '@/test/mock-api';
import { renderRoute } from '@/test/render';
import { meFixture } from '@/test/signed-in';

vi.mock('@/lib/supabase', () => import('@/test/signed-in'));

const serverLine = {
  id: 'c1',
  variantId: 'v40',
  perfumeId: 'p1',
  perfumeSlug: 'oud-noir',
  perfumeName: 'Oud Noir',
  variantLabel: 'Custom',
  volumeMl: '40.00',
  price: '1500.00',
  discountPrice: '1250.00',
  unitPrice: '1250.00',
  quantity: 2,
  lineTotal: '2500.00',
  minOrderQty: 1,
  maxOrderQty: 3,
  imageUrl: null,
  issue: null,
};

const quote = (over: Record<string, unknown> = {}) => ({
  lines: [serverLine],
  hasIssues: false,
  itemCount: 2,
  subtotal: '2500.00',
  discountTotal: '0.00',
  coupon: null,
  couponError: null,
  deliveryCharge: '200.00',
  grandTotal: '2700.00',
  currency: 'PKR',
  ...over,
});

const settings = {
  currency: 'PKR',
  'payments.enabled': ['cod', 'bank_transfer'],
  'payments.bankDetails': { bankName: '', accountTitle: '', accountNumber: '', iban: '' },
};

beforeEach(() => {
  useCartStore.getState().replace([
    {
      variantId: 'v40',
      perfumeSlug: 'oud-noir',
      perfumeName: 'Oud Noir',
      variantLabel: 'Custom',
      volumeMl: '40.00',
      unitPrice: '1000.00', // stale browser price — the server's wins
      imageUrl: null,
      quantity: 2,
      minOrderQty: 1,
      maxOrderQty: 3,
    },
  ]);
});
afterEach(() => {
  vi.restoreAllMocks();
  useCartStore.getState().clear();
});

describe('checkout', () => {
  it('shows server totals and places an idempotent order', async () => {
    const orderBodies: unknown[] = [];
    const keys: (string | null)[] = [];
    mockApi({
      '/me': { data: meFixture() },
      '/settings': { data: settings },
      '/me/addresses': { data: [] },
      'PUT /cart': { data: [serverLine] },
      'POST /cart/quote': { data: quote() },
      'POST /orders': (_url, init) => {
        orderBodies.push(JSON.parse(String(init?.body)));
        keys.push(new Headers(init?.headers).get('Idempotency-Key'));
        return { status: 201, body: { data: { id: 'o1', orderNumber: 'KS-1' } } };
      },
      '/orders/o1': { data: { id: 'o1' } },
    });
    const user = userEvent.setup();
    const { router } = renderRoute('/checkout');

    const summary = await screen.findByRole('complementary', { name: 'Order summary' });
    expect(await within(summary).findByText('Rs. 2,700')).toBeInTheDocument();
    expect(within(summary).getByText('Rs. 2,500', { selector: 'span' })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/recipient name/i), 'Ayesha Khan');
    await user.type(screen.getByLabelText(/^phone/i), '0300-1234567');
    await user.type(screen.getByLabelText(/^address/i), 'House 12, Street 4');
    await user.type(screen.getByLabelText(/^city/i), 'Lahore');
    await user.click(screen.getByRole('button', { name: /place order/i }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/account/orders/o1'));
    expect(orderBodies[0]).toMatchObject({
      paymentMethod: 'cod',
      saveAddress: true,
      address: { recipientName: 'Ayesha Khan', city: 'Lahore' },
    });
    expect(orderBodies[0]).not.toHaveProperty('grandTotal');
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(useCartStore.getState().lines).toEqual([]);
  });

  it('validates the new address before submitting', async () => {
    const post = vi.fn();
    mockApi({
      '/me': { data: meFixture() },
      '/settings': { data: settings },
      '/me/addresses': { data: [] },
      'PUT /cart': { data: [serverLine] },
      'POST /cart/quote': { data: quote() },
      'POST /orders': () => {
        post();
        return { status: 201, body: { data: { id: 'o1' } } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/checkout');
    await user.click(await screen.findByRole('button', { name: /place order/i }));
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(post).not.toHaveBeenCalled();
  });

  it('blocks checkout when a line has an issue', async () => {
    const bad = { ...serverLine, issue: 'unavailable' };
    mockApi({
      '/me': { data: meFixture() },
      '/settings': { data: settings },
      '/me/addresses': { data: [] },
      'PUT /cart': { data: [serverLine] },
      'POST /cart/quote': { data: quote({ lines: [bad], hasIssues: true }) },
    });
    renderRoute('/checkout');
    expect(await screen.findByText(/no longer available/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /place order/i })).toBeDisabled();
  });

  it('shows coupon errors from the server', async () => {
    mockApi({
      '/me': { data: meFixture() },
      '/settings': { data: settings },
      '/me/addresses': { data: [] },
      'PUT /cart': { data: [serverLine] },
      'POST /cart/quote': (_url, init) => {
        const body = JSON.parse(String(init?.body)) as { couponCode?: string };
        return {
          body: { data: quote(body.couponCode ? { couponError: 'This coupon has expired' } : {}) },
        };
      },
    });
    const user = userEvent.setup();
    renderRoute('/checkout');
    await user.type(await screen.findByLabelText('Coupon code'), 'OLD10');
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByText('This coupon has expired')).toBeInTheDocument();
  });
});
