import { vi } from 'vitest';

type Handler = (url: URL, init?: RequestInit) => { status?: number; body: unknown } | undefined;

/** Routes fetch calls to handlers by pathname (after /api/v1). Unmatched → 404. */
export function mockApi(handlers: Record<string, Handler | object>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const handler = handlers[`${init?.method ?? 'GET'} ${path}`] ?? handlers[path];
    const result =
      typeof handler === 'function'
        ? (handler as Handler)(url, init)
        : handler
          ? { body: handler }
          : undefined;
    const status = result?.status ?? (result ? 200 : 404);
    const body = result?.body ?? { error: { code: 'NOT_FOUND', message: 'Not found' } };
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  });
}

export const perfumeFixture = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  slug: 'oud-noir',
  name: 'Oud Noir',
  shortDescription: 'Smoky and rich',
  fragranceFamily: 'Woody',
  gender: 'men',
  isFeatured: true,
  isNewArrival: false,
  image: null,
  priceFrom: '1000.00',
  hasDiscount: true,
  variants: [
    {
      id: 'v30',
      volumeMl: '30.00',
      label: 'Regular',
      price: '1000.00',
      discountPrice: null,
      effectivePrice: '1000.00',
      discountPercent: null,
      minOrderQty: 1,
      maxOrderQty: null,
    },
    {
      id: 'v40',
      volumeMl: '40.00',
      label: 'Custom',
      price: '1500.00',
      discountPrice: '1250.00',
      effectivePrice: '1250.00',
      discountPercent: 17,
      minOrderQty: 1,
      maxOrderQty: 3,
    },
  ],
  ...over,
});
