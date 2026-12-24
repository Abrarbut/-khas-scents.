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
  permissions: ['admin:access', 'customers:read', 'roles:write', 'catalog:write'],
});
const people = {
  data: [
    {
      id: owner.id,
      email: owner.email,
      fullName: 'Owner',
      phone: null,
      createdAt: '2026-12-01T00:00:00Z',
      roles: ['customer', 'owner'],
    },
    {
      id: 'u2',
      email: 'staff@example.com',
      fullName: 'Sana',
      phone: null,
      createdAt: '2026-12-02T00:00:00Z',
      roles: ['customer'],
    },
  ],
  meta: { page: 1, pageSize: 20, total: 2 },
};

describe('team roles', () => {
  it('grants a role and never lets you change your own', async () => {
    let granted: unknown;
    mockApi({
      '/me': { data: owner },
      '/admin/users': people,
      'POST /admin/users/u2/roles': (_u, init) => {
        granted = JSON.parse(String(init?.body));
        return { body: { data: {} } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/users');
    expect(await screen.findByLabelText(`Owner role for ${owner.email}`)).toBeDisabled();
    await user.click(screen.getByLabelText('Orders role for staff@example.com'));
    await waitFor(() => expect(granted).toEqual({ role: 'order_staff' }));
  });

  it('shows the last-owner refusal from the server', async () => {
    mockApi({
      '/me': { data: owner },
      '/admin/users': {
        ...people,
        data: [{ ...people.data[1], roles: ['customer', 'owner'] }],
      },
      'DELETE /admin/users/u2/roles/owner': () => ({
        status: 409,
        body: { error: { code: 'CONFLICT', message: 'At least one owner must remain' } },
      }),
    });
    const user = userEvent.setup();
    renderRoute('/admin/users');
    await user.click(await screen.findByLabelText('Owner role for staff@example.com'));
    expect(await screen.findByText('At least one owner must remain')).toBeInTheDocument();
  });
});

describe('catalogue setup', () => {
  it('adds a category and a size preset', async () => {
    const posts: Record<string, unknown> = {};
    const record = (k: string) => (_u: URL, init?: RequestInit) => {
      posts[k] = JSON.parse(String(init?.body));
      return { status: 201, body: { data: {} } };
    };
    mockApi({
      '/me': { data: owner },
      '/admin/categories': { data: [] },
      '/admin/size-presets': {
        data: [{ id: 's1', volumeMl: '50.00', label: 'Regular', sortOrder: 0 }],
      },
      'POST /admin/categories': record('category'),
      'POST /admin/size-presets': record('preset'),
    });
    const user = userEvent.setup();
    renderRoute('/admin/catalog');
    await user.type(await screen.findByLabelText('New category'), 'Attar');
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    await user.type(screen.getByLabelText('Size (ml)'), '40');
    await user.type(screen.getByLabelText('Label'), 'Travel');
    await user.click(screen.getByRole('button', { name: 'Add size' }));
    await waitFor(() =>
      expect(posts.preset).toEqual({ volumeMl: '40', label: 'Travel', sortOrder: 1 }),
    );
    expect(posts.category).toEqual({ name: 'Attar', sortOrder: 0 });
  });
});
