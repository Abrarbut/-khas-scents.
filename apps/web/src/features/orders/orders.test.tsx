import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from '@/test/mock-api';
import { renderRoute } from '@/test/render';
import { meFixture } from '@/test/signed-in';

vi.mock('@/lib/supabase', () => import('@/test/signed-in'));
afterEach(() => vi.restoreAllMocks());

const order = (over: Record<string, unknown> = {}) => ({
  id: 'o1',
  orderNumber: 'KS-261225-ABCDEF',
  status: 'pending',
  paymentMethod: 'bank_transfer',
  paymentStatus: 'unpaid',
  subtotal: '2500.00',
  discountTotal: '0.00',
  deliveryCharge: '0.00',
  grandTotal: '2500.00',
  currency: 'PKR',
  couponCode: null,
  shipping: {
    name: 'Ayesha Khan',
    phone: '0300-1234567',
    line1: 'House 12',
    line2: null,
    city: 'Lahore',
    postalCode: null,
    instructions: null,
  },
  customerNotes: null,
  courierName: null,
  trackingNumber: null,
  createdAt: '2026-12-25T00:00:00Z',
  items: [
    {
      id: 'i1',
      perfumeId: 'p1',
      variantId: 'v40',
      perfumeName: 'Oud Noir',
      variantLabel: 'Custom',
      volumeMl: '40.00',
      unitPrice: '1500.00',
      discountPerUnit: '250.00',
      quantity: 2,
      lineTotal: '2500.00',
    },
  ],
  timeline: [{ status: 'pending', at: '2026-12-25T00:00:00Z' }],
  payment: { status: 'unpaid', reference: null, submittedProof: false },
  ...over,
});

const settings = {
  'contact.whatsapp': '923001234567',
  'payments.enabled': ['cod', 'bank_transfer'],
  'payments.bankDetails': {
    bankName: 'Example Bank',
    accountTitle: 'Khas Scents',
    accountNumber: '0123456789',
    iban: '',
  },
};

describe('customer orders', () => {
  it('lists orders', async () => {
    mockApi({
      '/me': { data: meFixture() },
      '/orders': {
        data: [
          {
            id: 'o1',
            orderNumber: 'KS-261225-ABCDEF',
            status: 'shipped',
            paymentMethod: 'cod',
            paymentStatus: 'unpaid',
            grandTotal: '2500.00',
            currency: 'PKR',
            createdAt: '2026-12-25T00:00:00Z',
            itemCount: 2,
            preview: ['Oud Noir 40ml × 2'],
          },
        ],
        meta: { page: 1, pageSize: 10, total: 1 },
      },
    });
    renderRoute('/account/orders');
    const link = await screen.findByRole('link', { name: /KS-261225-ABCDEF/ });
    expect(within(link).getByText('Shipped')).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/account/orders/o1');
  });

  it('shows the placed confirmation, items, timeline and bank details', async () => {
    mockApi({
      '/me': { data: meFixture() },
      '/orders/o1': { data: order() },
      '/settings': { data: settings },
    });
    renderRoute('/account/orders/o1?placed=1');
    expect(await screen.findByText(/has been placed/)).toBeInTheDocument();
    expect(screen.getByText('Oud Noir')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Order progress' })).toBeInTheDocument();
    expect(await screen.findByText('0123456789')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /message us on whatsapp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/923001234567'),
    );
  });

  it('submits a bank transfer reference', async () => {
    let submitted: unknown;
    mockApi({
      '/me': { data: meFixture() },
      '/orders/o1': { data: order() },
      '/settings': { data: settings },
      'POST /orders/o1/payment-proof': (_u, init) => {
        submitted = JSON.parse(String(init?.body));
        return {
          body: {
            data: order({
              paymentStatus: 'pending_verification',
              payment: {
                status: 'pending_verification',
                reference: 'TRX-1',
                submittedProof: false,
              },
            }),
          },
        };
      },
    });
    const user = userEvent.setup();
    renderRoute('/account/orders/o1');
    await user.type(await screen.findByLabelText(/transaction reference/i), 'TRX-1');
    await user.click(screen.getByRole('button', { name: /submit payment/i }));
    expect(await screen.findByText(/awaiting verification/)).toBeInTheDocument();
    expect(submitted).toEqual({ reference: 'TRX-1' });
  });

  it('cancels a pending order after confirmation', async () => {
    mockApi({
      '/me': { data: meFixture() },
      '/orders/o1': { data: order({ paymentMethod: 'cod' }) },
      '/settings': { data: settings },
      'POST /orders/o1/cancel': {
        data: order({
          status: 'cancelled',
          timeline: [
            { status: 'pending', at: '2026-12-25T00:00:00Z' },
            { status: 'cancelled', at: '2026-12-25T01:00:00Z' },
          ],
        }),
      },
    });
    const user = userEvent.setup();
    renderRoute('/account/orders/o1');
    await user.click(await screen.findByRole('button', { name: 'Cancel order' }));
    await user.click(screen.getByRole('button', { name: /yes, cancel/i }));
    expect(await screen.findByText(/this order was cancelled/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });

  it('shows not found for other orders', async () => {
    mockApi({ '/me': { data: meFixture() } });
    renderRoute('/account/orders/nope');
    expect(await screen.findByText('Order not found')).toBeInTheDocument();
  });

  it('orders again, adding still-available items and naming the rest', async () => {
    mockApi({
      '/me': { data: meFixture() },
      '/orders/o1': { data: order({ status: 'delivered', paymentMethod: 'cod' }) },
      '/orders/o1/reorder': {
        data: [
          {
            variantId: 'v1',
            perfumeSlug: 'oud-noir',
            perfumeName: 'Oud Noir',
            variantLabel: 'Medium',
            volumeMl: '50.00',
            unitPrice: '1500.00',
            imageUrl: null,
            quantity: 2,
            minOrderQty: 1,
            maxOrderQty: null,
            available: true,
          },
          {
            variantId: 'v2',
            perfumeSlug: 'old',
            perfumeName: 'Retired Rose',
            variantLabel: 'Small',
            volumeMl: '30.00',
            unitPrice: '900.00',
            imageUrl: null,
            quantity: 1,
            minOrderQty: 1,
            maxOrderQty: null,
            available: false,
          },
        ],
      },
    });
    const user = userEvent.setup();
    renderRoute('/account/orders/o1');
    await user.click(await screen.findByRole('button', { name: 'Order again' }));
    expect(await screen.findByText(/no longer available: retired rose/i)).toBeInTheDocument();
    const { useCartStore } = await import('@/stores/cart');
    expect(useCartStore.getState().lines).toEqual([
      expect.objectContaining({ variantId: 'v1', quantity: 2 }),
    ]);
  });
});
