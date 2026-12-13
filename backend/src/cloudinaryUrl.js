// https://res.cloudinary.com/<cloud>/image/upload/v1712345678/hotel-platform/<uuid>.jpg
//   -> hotel-platform/<uuid>
export function publicIdFromUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.hostname !== 'res.cloudinary.com') return null;
  const match = /\/image\/upload\/(?:v\d+\/)?(.+)\.[A-Za-z0-9]+$/.exec(parsed.pathname);
  return match ? decodeURIComponent(match[1]) : null;
}