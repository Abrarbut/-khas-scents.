import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiClientError, setTokenGetter } from './api';

const mockFetch = (status: number, body: unknown) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );

afterEach(() => {
  vi.restoreAllMocks();
  setTokenGetter(async () => null);
});

describe('api client', () => {
  it('unwraps the data envelope', async () => {
    mockFetch(200, { data: { status: 'ok' } });
    await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
  });

  it('attaches the bearer token when signed in', async () => {
    setTokenGetter(async () => 'tok123');
    const spy = mockFetch(200, { data: null });
    await api.get('/me');
    const init = spy.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok123');
  });

  it('drops empty query parameters', async () => {
    const spy = mockFetch(200, { data: [], meta: { page: 1, pageSize: 20, total: 0 } });
    await api.page('/perfumes', { query: { q: '', page: 2, category: undefined } });
    expect(String(spy.mock.calls[0]![0])).toMatch(/\/perfumes\?page=2$/);
  });

  it('throws ApiClientError with server error details', async () => {
    mockFetch(409, { error: { code: 'CONFLICT', message: 'Version mismatch', requestId: 'r1' } });
    const err = await api.post('/x', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Version mismatch',
      requestId: 'r1',
    });
  });

  it('maps network failures to NETWORK_ERROR', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api.get('/x')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });
});
