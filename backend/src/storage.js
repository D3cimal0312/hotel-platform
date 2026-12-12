import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import { config } from './config.js';
import { log } from './logger.js';
import { publicIdFromUrl } from './cloudinaryUrl.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = path.resolve(here, '../uploads');

// With CLOUDINARY_URL set, photos live on Cloudinary (the server disk is not permanent on Render).
// Without it, they go to ./uploads, which is what the tests use.
const useCloud = Boolean(config.cloudinaryUrl);
if (useCloud) cloudinary.config({ secure: true }); // reads CLOUDINARY_URL from the environment

function uploadToCloud(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'hotel-platform', public_id: crypto.randomUUID(), resource_type: 'image', overwrite: false },
      (error, result) => (error ? reject(error) : resolve(result.secure_url))
    );
    stream.end(buffer);
  });
}

// Saves the file under a random name (never the client's file name) and returns its URL or path.
export async function saveImage(buffer, ext) {
  if (useCloud) return uploadToCloud(buffer);
  await fs.mkdir(uploadDir, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(uploadDir, name), buffer);
  return `/uploads/${name}`;
}

// path.basename strips any directory parts, so a crafted URL cannot reach outside uploadDir.
export const filePathFor = (url) => path.join(uploadDir, path.basename(url));

// Handles both kinds of stored URL, so switching between local disk and Cloudinary never strands a photo.
// A failed cleanup is logged but never fails the request: the database change already succeeded.
export async function deleteImage(url) {
  if (!url) return;
  try {
    if (url.startsWith('/uploads/')) {
      await fs.unlink(filePathFor(url));
      return;
    }
    const publicId = publicIdFromUrl(url);
    if (publicId && useCloud) await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
  } catch (err) {
    if (err.code !== 'ENOENT') log('image_delete_failed', { message: err.message });
  }
}