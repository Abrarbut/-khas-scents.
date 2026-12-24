import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from '@/test/mock-api';
import { renderRoute } from '@/test/render';
import { meFixture } from '@/test/signed-in';

vi.mock('@/lib/supabase', () => import('@/test/signed-in'));
afterEach(() => vi.restoreAllMocks());

const admin = meFixture({
  roles: ['admin'],
  permissions: [
    'admin:access',
    'catalog:write',
    'formulas:read',
    'formulas:write',
    'inventory:read',
  ],
});

const perfume = {
  id: 'p1',
  name: 'Oud Noir',
  slug: 'oud-noir',
  shortDescription: null,
  description: null,
  fragranceFamily: 'Woody',
  topNotes: ['Bergamot'],
  middleNotes: [],
  baseNotes: ['Oud'],
  occasion: null,
  gender: 'unisex',
  longevity: null,
  projection: null,
  isActive: false,
  isFeatured: false,
  isNewArrival: false,
  archivedAt: null,
  version: 3,
  updatedAt: '2026-12-25T00:00:00Z',
  variants: [
    {
      id: 'v1',
      perfumeId: 'p1',
      volumeMl: '50.00',
      label: 'Medium',
      price: '1500.00',
      discountPrice: null,
      isActive: true,
      minOrderQty: 1,
      maxOrderQty: null,
      sortOrder: 0,
      version: 1,
    },
  ],
  images: [],
  categoryIds: [],
};

const materials = {
  data: [
    {
      id: 'm1',
      sku: 'OIL-OUD',
      name: 'Oud oil',
      materialType: 'fragrance_oil',
      unit: 'ml',
      physicalQty: '100',
      reservedQty: '0',
      availableQty: '100',
      minStockThreshold: '0',
      isLowStock: false,
      isActive: true,
      version: 1,
      description: null,
    },
    {
      id: 'm2',
      sku: 'ALC',
      name: 'Perfumer alcohol',
      materialType: 'alcohol',
      unit: 'l',
      physicalQty: '10',
      reservedQty: '0',
      availableQty: '10',
      minStockThreshold: '0',
      isLowStock: false,
      isActive: true,
      version: 1,
      description: null,
    },
  ],
  meta: { page: 1, pageSize: 50, total: 2 },
};

const base = {
  '/me': { data: admin },
  '/admin/perfumes/p1': { data: perfume },
  '/admin/categories': { data: [] },
  '/admin/perfumes/p1/capacity': { data: { formulaId: null, variants: [] } },
  '/admin/inventory-items': materials,
  '/admin/variants/v1/packaging': { data: [] },
};

describe('product admin', () => {
  it('creates a hidden perfume and opens it', async () => {
    let body: unknown;
    mockApi({
      ...base,
      '/admin/perfumes': { data: [], meta: { page: 1, pageSize: 20, total: 0 } },
      'POST /admin/perfumes': (_u, init) => {
        body = JSON.parse(String(init?.body));
        return { status: 201, body: { data: perfume } };
      },
      '/admin/perfumes/p1/formulas': { data: [] },
    });
    const user = userEvent.setup();
    const { router } = renderRoute('/admin/products');
    await user.type(await screen.findByLabelText('New perfume name'), 'Oud Noir');
    await user.click(screen.getByRole('button', { name: 'Create perfume' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/products/p1'));
    expect(body).toEqual({ name: 'Oud Noir', isActive: false });
  });

  it('warns when there is no active formula and saves a new draft', async () => {
    let saved: unknown;
    mockApi({
      ...base,
      '/admin/perfumes/p1/formulas': { data: [] },
      'POST /admin/perfumes/p1/formulas': (_u, init) => {
        saved = JSON.parse(String(init?.body));
        return { status: 201, body: { data: { id: 'f1', status: 'draft', ingredients: [] } } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/products/p1');
    expect(await screen.findByText(/no active formula/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New version' }));
    await user.selectOptions(await screen.findByLabelText('Ingredient 1'), 'm2');
    // Units follow the material's dimension: alcohol is stored in litres → ml/l only.
    expect(screen.getByLabelText('Ingredient 1 unit')).toHaveValue('l');
    await user.selectOptions(screen.getByLabelText('Ingredient 1 unit'), 'ml');
    await user.type(screen.getByLabelText('Ingredient 1 quantity'), '80');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() =>
      expect(saved).toMatchObject({
        mode: 'per_bottle',
        referenceOutputQty: '100',
        ingredients: [{ itemId: 'm2', quantity: '80', unit: 'ml' }],
      }),
    );
  });

  it('sends the version when saving details', async () => {
    let patch: unknown;
    mockApi({
      ...base,
      '/admin/perfumes/p1/formulas': { data: [] },
      'PATCH /admin/perfumes/p1': (_u, init) => {
        patch = JSON.parse(String(init?.body));
        return { body: { data: { ...perfume, version: 4 } } };
      },
    });
    const user = userEvent.setup();
    renderRoute('/admin/products/p1');
    await user.click(await screen.findByRole('checkbox', { name: 'Featured' }));
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() =>
      expect(patch).toMatchObject({
        version: 3,
        isFeatured: true,
        topNotes: ['Bergamot'],
        baseNotes: ['Oud'],
      }),
    );
  });

  it('uploads an image file and explains when storage is not set up', async () => {
    let sent: { type?: string; alt?: string | null } = {};
    mockApi({
      ...base,
      '/admin/perfumes/p1/formulas': { data: [] },
      'POST /admin/perfumes/p1/images/upload': (url, init) => {
        sent = {
          type: new Headers(init?.headers).get('Content-Type') ?? undefined,
          alt: url.searchParams.get('alt'),
        };
        return {
          status: 503,
          body: { error: { code: 'INTERNAL_ERROR', message: 'Image storage is not configured' } },
        };
      },
    });
    const user = userEvent.setup();
    const { container } = renderRoute('/admin/products/p1');
    await screen.findByText('Upload image');
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(
      input,
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'a.jpg', { type: 'image/jpeg' }),
    );
    expect(await screen.findByText(/image storage is not set up yet/i)).toBeInTheDocument();
    expect(sent).toEqual({ type: 'image/jpeg', alt: 'Oud Noir' });
  });
});
