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
  permissions: ['admin:access', 'finance:read', 'finance:write'],
});
const list = {
  data: [
    {
      id: 'e1',
      category: 'Rent',
      description: 'Shop',
      amount: '25000.00',
      incurredOn: '2026-12-01',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ],
  meta: {
    page: 1,
    pageSize: 50,
    total: 1,
    summary: { total: '25000.00', byCategory: [{ category: 'Rent', total: '25000.00' }] },
  },
};

describe('expenses', () => {
  it('lists totals and records a new expense', async () => {
    let body: unknown;
    mockApi({
      '/me': { data: owner },
      '/admin/expenses': list,
      'POST /admin/expenses': (_u, init) => {
        body = JSON.parse(String(init?.body));
        return { status: 201, body: { data: {} } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/expenses');
    expect(await screen.findAllByText('Rs. 25,000')).not.toHaveLength(0);
    await user.type(screen.getByLabelText('Category'), 'Marketing');
    await user.type(screen.getByLabelText('Amount (Rs.)'), '4000');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await waitFor(() =>
      expect(body).toMatchObject({ category: 'Marketing', amount: '4000', description: null }),
    );
  });

  it('is read-only without finance:write', async () => {
    mockApi({
      '/me': {
        data: meFixture({ roles: ['admin'], permissions: ['admin:access', 'finance:read'] }),
      },
      '/admin/expenses': list,
    });
    renderRoute('/admin/expenses');
    expect(await screen.findByText('Shop')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add expense' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
