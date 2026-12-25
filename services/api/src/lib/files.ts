import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import multer from 'multer';
import { env } from '@navuka/config';
import { badRequest } from './errors.ts';

/** Local disk storage for development. Production swaps this for private S3 objects behind the same two functions. */
const root = resolve(env.UPLOAD_DIR);
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10 } });

/** Trusts the file's first bytes, never the name or type the client claims. */
function sniff(b: Buffer): { mime: string; ext: string } | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

export async function saveFile(buffer: Buffer): Promise<{ key: string; mime: string }> {
  const type = sniff(buffer);
  if (!type) throw badRequest('FILE_TYPE', 'Upload a JPG, PNG or PDF file.');
  const key = `${randomUUID()}.${type.ext}`;
  await mkdir(root, { recursive: true });
  await writeFile(resolve(root, key), buffer, { mode: 0o600 });
  return { key, mime: type.mime };
}
export const filePath = (key: string): string => resolve(root, key.replace(/[^\w.-]/g, ''));
