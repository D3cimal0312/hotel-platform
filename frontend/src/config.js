export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

// Room photos are stored by the backend and referenced by path.
export const imageSrc = (path) => (path ? `${API_URL}${path}` : null);