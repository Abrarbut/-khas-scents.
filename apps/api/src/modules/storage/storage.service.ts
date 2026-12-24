import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { extensionFor, type ImageMime } from './image-type.js';

export class StorageUnavailableError extends AppError {
  constructor() {
    super(503, 'INTERNAL_ERROR', 'Image storage is not configured');
  }
}

/** Uploads to Supabase Storage with the service-role key (backend only). */
export async function uploadProductImage(perfumeId: string, body: Uint8Array, mime: ImageMime) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, STORAGE_BUCKET } = env();
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new StorageUnavailableError();

  // Random names: never use the client's filename.
  const path = `perfumes/${perfumeId}/${randomUUID()}.${extensionFor[mime]}`;
  const base = SUPABASE_URL.replace(/\/$/, '');
  const res = await fetch(`${base}/storage/v1/object/${STORAGE_BUCKET}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'x-upsert': 'false',
    },
    body,
  });
  if (!res.ok) throw new AppError(502, 'INTERNAL_ERROR', 'Image upload failed');
  return { storagePath: path, url: `${base}/storage/v1/object/public/${STORAGE_BUCKET}/${path}` };
}

export async function deleteStoredObject(path: string) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, STORAGE_BUCKET } = env();
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return;
  await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${STORAGE_BUCKET}/${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
  }).catch(() => undefined);
}
