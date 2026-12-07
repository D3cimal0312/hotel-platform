import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = path.resolve(here, '../uploads');

// Saves the file under a random name (never the client's file name) and returns its public URL path.
export async function saveImage(buffer, ext) {
  await fs.mkdir(uploadDir, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(uploadDir, name), buffer);
  return `/uploads/${name}`;
}

// path.basename strips any directory parts, so a crafted URL cannot reach outside uploadDir.
export const filePathFor = (url) => path.join(uploadDir, path.basename(url));

export async function deleteImage(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  try {
    await fs.unlink(filePathFor(url));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err; 
  }
}