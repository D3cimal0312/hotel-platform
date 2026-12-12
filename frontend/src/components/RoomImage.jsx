import { API_URL } from '../config.js';
import { cloudinaryVariant, isCloudinary, resolveImageUrl } from '../imageUrl.js';

// Cloudinary photos: browsers that support AVIF get AVIF (smallest), the rest get WebP or JPEG.
// Each is requested at the size shown (1x) and double that (2x) for sharp phone screens.
export function RoomImage({ url, width, alt, className, lazy = false }) {
  if (!url) return null;
  const loading = lazy ? 'lazy' : undefined;

  if (!isCloudinary(url)) {
    return <img className={className} src={resolveImageUrl(url, API_URL)} alt={alt} loading={loading} />;
  }

  const srcSet = (format) =>
    `${cloudinaryVariant(url, { width, format })} 1x, ${cloudinaryVariant(url, { width: width * 2, format })} 2x`;

  return (
    <picture>
      <source type="image/avif" srcSet={srcSet('avif')} />
      <img
        className={className}
        src={cloudinaryVariant(url, { width, format: 'auto' })}
        srcSet={srcSet('auto')}
        alt={alt}
        loading={loading}
        decoding="async"
      />
    </picture>
  );
}