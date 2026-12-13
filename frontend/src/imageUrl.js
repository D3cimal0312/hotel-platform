// Photos are either a path on our own server ("/uploads/x.jpg") or a full address (Cloudinary).
export function resolveImageUrl(path, apiUrl = '') {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${apiUrl}${path}`;
}

export const isCloudinary = (url) => typeof url === 'string' && url.startsWith('https://res.cloudinary.com/') && url.includes('/image/upload/');

// Asks Cloudinary for a resized copy in the best format.
//   format "avif": the .avif version (for browsers that support it, chosen by <picture>)
//   format "auto": Cloudinary picks WebP, JPEG and so on for the visitor's browser
// Transformations go right after "/upload/", before the version number.
export function cloudinaryVariant(url, { width, format = 'auto' }) {
  const marker = '/image/upload/';
  const at = url.indexOf(marker) + marker.length;
  const head = url.slice(0, at);
  const rest = url.slice(at).replace(/\.[A-Za-z0-9]+$/, ''); // drop the original extension
  const steps = `${format === 'avif' ? '' : 'f_auto,'}q_auto,c_limit,w_${width}`;
  return `${head}${steps}/${rest}${format === 'avif' ? '.avif' : ''}`;
}