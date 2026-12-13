export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

// Qquick feedback before uploading. The server still inspects the real file contents.
export function checkImageFile(file) {
  if (!file) return 'Choose an image';
  if (!ALLOWED_TYPES.includes(file.type)) return 'Use a PNG, JPEG or WebP image';
  if (file.size > MAX_IMAGE_BYTES) return 'The image must be 2 MB or smaller';
  return '';
}