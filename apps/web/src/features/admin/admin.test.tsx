import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from '@/test/mock-api';
import { renderRoute } from '@/test/render';
import { meFixture } from '@/test/signed-in';

vi.mock('@/lib/supabase', () => import('@/test/signed-in'));
afterEach(() => vi.restoreAllMocks());

const ALL = [
  'admin:access',
  'orders:read',
  'orders:write',
  'production:read',
  'production:write',
  'inventory:read',
  'inventory:write',
  'finance:read',
  'finance:write',
  'catalog:write',
];
const admin = meFixture({ roles: ['admin'], permissions: ALL });
const orderStaff = meFixture({
  roles: ['order_staff'],
  permissions: ['admin:access', 'orders:read', 'orders:write'],
});

const summary = (finance: boolean) => ({
  period: { from: '2026-11-26', to: '2026-12-25' },
  orders: { count: 4, cancelled: 1, byStatus: { pending: 2, delivered: 2 }, pendingAction: 2 },
  finance: finance
    ? {
        revenue: '12000.00',
        paidRevenue: '6000.00',
        discounts: '0.00',
        averageOrderValue: '3000.00',
        completedProduction: {
          revenue: '6000.00',
          materialCost: '1500.00',
          grossMargin: '4500.00',
        },
        expenses: '1200.00',
        estimatedOperatingProfit: '3300.00',
      }
    : null,
  topPerfumes: [{ perfumeId: 'p1', name: 'Oud Noir', units: 5 }],
  daily: [{ day: '2026-12-25', orders: 4 }],
  lowStock: [
    {
      id: 'i1',
      name: 'Rose oil',
      sku: 'OIL-ROSE',
      unit: 'ml',
      availableQty: '5.0000',
      minStockThreshold: '50.0000',
    },
  ],
  production: { inProduction: 1, awaitingQc: 0, completedInPeriod: 2 },
});

const adminOrder = {
  id: 'o1',
  orderNumber: 'KS-261225-ABCDEF',
  status: 'pending',
  paymentMethod: 'cod',
  paymentStatus: 'unpaid',
  subtotal: '3000.00',
  discountTotal: '0.00',
  deliveryCharge: '0.00',
  grandTotal: '3000.00',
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
      variantId: 'v1',
      perfumeName: 'Oud Noir',
      variantLabel: 'Medium',
      volumeMl: '50.00',
      unitPrice: '1500.00',
      discountPerUnit: '0.00',
      quantity: 2,
      lineTotal: '3000.00',
    },
  ],
  timeline: [],
  userId: 'u2',
  customer: { email: 'buyer@example.com', fullName: 'Ayesha Khan' },
  adminNotes: null,
  cancelledReason: null,
  allowedTransitions: ['confirmed', 'cancelled'],
  history: [
    {
      id: 'h1',
      fromStatus: null,
      toStatus: 'pending',
      note: null,
      isCustomerVisible: true,
      actorEmail: 'buyer@example.com',
      createdAt: '2026-12-25T00:00:00Z',
    },
  ],
  payments: [],
  reservations: [],
  batches: [],
};

describe('admin area', () => {
  it('redirects customers away from admin', async () => {
    mockApi({
      '/me': { data: meFixture() },
      '/perfumes': { data: [], meta: { page: 1, pageSize: 12, total: 0 } },
    });
    const { router } = renderRoute('/admin');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('shows the dashboard with finance figures for admins', async () => {
    mockApi({ '/me': { data: admin }, '/admin/analytics/summary': { data: summary(true) } });
    renderRoute('/admin');
    expect(await screen.findByText('Rs. 12,000')).toBeInTheDocument();
    expect(screen.getByText('Rose oil')).toBeInTheDocument();
    expect(screen.getByText('Rs. 3,300')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Admin' });
    expect(within(nav).getByRole('link', { name: /inventory/i })).toBeInTheDocument();
  });

  it('hides money and unpermitted sections from order staff', async () => {
    mockApi({ '/me': { data: orderStaff }, '/admin/analytics/summary': { data: summary(false) } });
    renderRoute('/admin');
    expect(await screen.findByText('Awaiting confirmation')).toBeInTheDocument();
    expect(screen.queryByText(/revenue/i)).not.toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Admin' });
    expect(within(nav).queryByRole('link', { name: /inventory/i })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /orders/i })).toBeInTheDocument();
  });

  it('explains material shortfalls when confirming an order', async () => {
    mockApi({
      '/me': { data: admin },
      '/admin/orders/o1': { data: adminOrder },
      'POST /admin/orders/o1/transition': () => ({
        status: 422,
        body: {
          error: {
            code: 'INSUFFICIENT_STOCK',
            message: 'Insufficient stock for one or more materials',
            details: [
              {
                itemId: 'm1',
                itemName: 'Oud oil',
                unit: 'ml',
                required: '110.0000',
                available: '105.0000',
              },
            ],
          },
        },
      }),
    });
    const user = userEvent.setup();
    renderRoute('/admin/orders/o1');
    await user.click(await screen.findByRole('button', { name: 'Confirmed' }));
    await user.click(screen.getByRole('button', { name: 'Mark as Confirmed' }));
    expect(await screen.findByText(/oud oil: needs 110 ml, available 105 ml/i)).toBeInTheDocument();
  });

  it('requires a reason before cancelling', async () => {
    let body: unknown;
    mockApi({
      '/me': { data: admin },
      '/admin/orders/o1': { data: adminOrder },
      'POST /admin/orders/o1/transition': (_u, init) => {
        body = JSON.parse(String(init?.body));
        return { body: { data: { ...adminOrder, status: 'cancelled', allowedTransitions: [] } } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/orders/o1');
    await user.click(await screen.findByRole('button', { name: 'Cancel order' }));
    const submit = screen.getAllByRole('button', { name: 'Cancel order' }).at(-1)!;
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText(/reason/i), 'Customer unreachable');
    await user.click(submit);
    await waitFor(() =>
      expect(body).toMatchObject({
        to: 'cancelled',
        note: 'Customer unreachable',
        customerVisible: true,
      }),
    );
  });

  it('prints an invoice from the order snapshot with the COD amount to collect', async () => {
    mockApi({
      '/me': { data: admin },
      '/admin/orders/o1': { data: adminOrder },
      '/settings': {
        data: { 'store.name': 'Khas Scents', 'contact.phone': '0300 0000000' },
      },
    });
    renderRoute('/admin/orders/o1/invoice');
    const invoice = await screen.findByRole('article', {
      name: `Invoice ${adminOrder.orderNumber}`,
    });
    expect(invoice).toHaveTextContent(adminOrder.shipping.name);
    expect(invoice).toHaveTextContent('0300 0000000');
    if (adminOrder.paymentMethod === 'cod') expect(invoice).toHaveTextContent(/collect/i);
    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument();
  });

  it('exports the current order filters as CSV', async () => {
    let exported: URL | undefined;
    mockApi({
      '/me': { data: admin },
      '/admin/orders': { data: [], meta: { page: 1, pageSize: 20, total: 0 } },
      '/admin/orders/export.csv': (url) => {
        exported = url;
        return { body: 'Order number\r\n' };
      },
    });
    const createUrl = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    renderRoute('/admin/orders?status=pending&page=2');
    await user.click(await screen.findByRole('button', { name: 'Export CSV' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(exported?.searchParams.get('status')).toBe('pending');
    expect(exported?.searchParams.has('page')).toBe(false);
    expect(createUrl).toHaveBeenCalled();
  });

  it('changes the dashboard period from presets', async () => {
    const asked: string[] = [];
    mockApi({
      '/me': { data: admin },
      '/admin/analytics/summary': (url) => {
        asked.push(`${url.searchParams.get('from')}..${url.searchParams.get('to')}`);
        return { body: { data: summary(true) } };
      },
    });
    const user = userEvent.setup();
    const { router } = renderRoute('/admin');
    await user.click(await screen.findByRole('button', { name: '7 days' }));
    await waitFor(() => expect(router.state.location.search).toMatch(/from=\d{4}-\d{2}-\d{2}&to=/));
    await waitFor(() => expect(asked.at(-1)).toMatch(/^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/));
    expect(asked[0]).toBe('null..null');
  });

  it('flags expired and soon-expiring materials', async () => {
    const { localDaysAgo } = await import('@/lib/dates');
    const item = (id: string, name: string, expiryDate: string | null) => ({
      id,
      sku: id.toUpperCase(),
      name,
      materialType: 'fragrance_oil',
      unit: 'ml',
      physicalQty: '10',
      reservedQty: '0',
      availableQty: '10',
      minStockThreshold: '0',
      isLowStock: false,
      isActive: true,
      version: 1,
      description: null,
      expiryDate,
    });
    mockApi({
      '/me': { data: admin },
      '/admin/inventory-items': {
        data: [
          item('a', 'Old oil', localDaysAgo(1)),
          item('b', 'Soon oil', localDaysAgo(-10)),
          item('c', 'Fresh oil', null),
        ],
        meta: { page: 1, pageSize: 20, total: 3 },
      },
      '/admin/suppliers': { data: [] },
    });
    renderRoute('/admin/inventory');
    expect(await screen.findByText(/^Expired /)).toHaveClass('text-red-800');
    expect(screen.getByText(/^Expires /)).toHaveClass('text-amber-800');
  });
});
