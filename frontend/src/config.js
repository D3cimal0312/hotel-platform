import { resolveImageUrl } from './imageUrl.js';

// Empty in development (Vite proxies /api). In production, VITE_API_URL points at the backend.
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export const imageSrc = (path) => resolveImageUrl(path, API_URL);