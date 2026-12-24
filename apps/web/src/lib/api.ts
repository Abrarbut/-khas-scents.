import type { ApiError, ErrorCode, PageMeta } from '@khas/shared';
import { config } from './config';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'NETWORK_ERROR',
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

type TokenGetter = () => Promise<string | null>;
let getToken: TokenGetter = async () => null;

/** Registered by the auth provider so requests carry the Supabase access token. */
export function setTokenGetter(fn: TokenGetter) {
  getToken = fn;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Raw binary body (e.g. an image file); sent with its own type. */
  file?: Blob;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = new URL(config.apiUrl.replace(/\/$/, '') + path);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  return url.toString();
}

async function send(path: string, opts: RequestOptions = {}) {
  const token = await getToken();
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.file) headers['Content-Type'] = opts.file.type || 'application/octet-stream';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.file ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Check your connection.',
    );
  }

  const json = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const e = (json as ApiError | null)?.error;
    throw new ApiClientError(
      res.status,
      e?.code ?? 'INTERNAL_ERROR',
      e?.message ?? `Request failed (${res.status})`,
      e?.details,
      e?.requestId,
    );
  }
  return json as { data: unknown; meta?: PageMeta } | null;
}

/**
 * Authenticated file download (e.g. CSV export): fetches with the bearer
 * token and saves the response through a temporary object URL.
 */
export async function downloadFile(
  path: string,
  filename: string,
  query?: RequestOptions['query'],
) {
  const token = await getToken();
  const res = await fetch(buildUrl(path, query), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  }).catch(() => {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Check your connection.',
    );
  });
  if (!res.ok) {
    const e = ((await res.json().catch(() => null)) as ApiError | null)?.error;
    throw new ApiClientError(
      res.status,
      e?.code ?? 'INTERNAL_ERROR',
      e?.message ?? `Download failed (${res.status})`,
    );
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return { truncated: res.headers.get('X-Export-Truncated') === 'true' };
}

export const api = {
  async upload<T>(
    path: string,
    file: Blob,
    opts?: Omit<RequestOptions, 'method' | 'body' | 'file'>,
  ): Promise<T> {
    return (await send(path, { ...opts, method: 'POST', file }))?.data as T;
  },
  async get<T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    return (await send(path, opts))?.data as T;
  },
  async page<T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) {
    const json = await send(path, opts);
    return { data: (json?.data ?? []) as T[], meta: json?.meta as PageMeta };
  },
  async post<T>(
    path: string,
    body?: unknown,
    opts?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return (await send(path, { ...opts, method: 'POST', body }))?.data as T;
  },
  async patch<T>(
    path: string,
    body?: unknown,
    opts?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return (await send(path, { ...opts, method: 'PATCH', body }))?.data as T;
  },
  async put<T>(
    path: string,
    body?: unknown,
    opts?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return (await send(path, { ...opts, method: 'PUT', body }))?.data as T;
  },
  async delete<T = void>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    return (await send(path, { ...opts, method: 'DELETE' }))?.data as T;
  },
};
