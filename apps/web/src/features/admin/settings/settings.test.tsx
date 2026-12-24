import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from '@/test/mock-api';
import { renderRoute } from '@/test/render';
import { meFixture } from '@/test/signed-in';

vi.mock('@/lib/supabase', () => import('@/test/signed-in'));
afterEach(() => vi.restoreAllMocks());

const owner = meFixture({
  roles: ['owner'],
  permissions: ['admin:access', 'settings:write', 'marketing:write'],
});
const settings = {
  currency: 'PKR',
  'store.name': 'Khas Scents',
  'contact.phone': '',
  'contact.whatsapp': '',
  'contact.email': '',
  'contact.address': '',
  'social.instagram': '',
  'social.facebook': '',
  'social.tiktok': '',
  'payments.enabled': ['cod', 'bank_transfer'],
  'payments.bankDetails': { bankName: '', accountTitle: '', accountNumber: '', iban: '' },
  'orders.maxPendingCodPerCustomer': 3,
};

describe('store settings', () => {
  it('warns about missing bank details and saves edits', async () => {
    let body: Record<string, unknown> | undefined;
    mockApi({
      '/me': { data: owner },
      '/admin/settings': { data: settings },
      'PATCH /admin/settings': (_u, init) => {
        body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return { body: { data: body } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/settings');
    expect(await screen.findByText(/no account number is set/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/whatsapp number/i), '923001234567');
    await user.type(screen.getByLabelText(/account number/i), '0123456789');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() => expect(body?.['contact.whatsapp']).toBe('923001234567'));
    expect(body?.['payments.bankDetails']).toMatchObject({ accountNumber: '0123456789' });
  });

  it('creates a coupon', async () => {
    let body: unknown;
    mockApi({
      '/me': { data: owner },
      '/admin/coupons': { data: [] },
      '/admin/delivery-rules': { data: [] },
      '/admin/testimonials': { data: [] },
      'POST /admin/coupons': (_u, init) => {
        body = JSON.parse(String(init?.body));
        return { status: 201, body: { data: {} } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/promotions');
    await user.type(await screen.findByLabelText('Code'), 'eid25');
    await user.type(screen.getByLabelText('Percent off'), '25');
    await user.type(screen.getByLabelText(/maximum discount/i), '500');
    await user.click(screen.getByRole('button', { name: 'Create coupon' }));
    await waitFor(() =>
      expect(body).toMatchObject({
        code: 'EID25',
        type: 'percentage',
        value: '25',
        maxDiscount: '500',
        perUserLimit: 1,
        usageLimit: null,
      }),
    );
  });

  it('adds a customer review with stars', async () => {
    let body: unknown;
    mockApi({
      '/me': { data: owner },
      '/admin/coupons': { data: [] },
      '/admin/delivery-rules': { data: [] },
      '/admin/testimonials': { data: [] },
      'POST /admin/testimonials': (_u, init) => {
        body = JSON.parse(String(init?.body));
        return { status: 201, body: { data: {} } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/promotions');
    await user.type(await screen.findByLabelText('Customer name'), 'Ayesha');
    await user.type(screen.getByLabelText('Review'), 'Lovely and long lasting.');
    await user.selectOptions(screen.getByLabelText('Stars'), '5');
    await user.click(screen.getByRole('button', { name: 'Add review' }));
    await waitFor(() =>
      expect(body).toEqual({
        authorName: 'Ayesha',
        quote: 'Lovely and long lasting.',
        rating: 5,
        sortOrder: 0,
        isActive: true,
      }),
    );
  });
});
