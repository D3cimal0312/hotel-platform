// Pure rules, so they can be tested without touching process.env.
export function parseOrigins(raw) {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function productionProblems({ origins, cloudinaryUrl, databaseUrl }) {
  const problems = [];
  if (origins.length === 0) problems.push('CORS_ORIGIN must list the front-end address');
  for (const origin of origins) {
    if (origin === '*') problems.push('CORS_ORIGIN must not be *');
    else if (!origin.startsWith('https://')) problems.push(`CORS_ORIGIN must use https: ${origin}`);
  }
  if (!cloudinaryUrl) problems.push('CLOUDINARY_URL is required (the server disk is not permanent)');
  if (/localhost|127\.0\.0\.1/.test(databaseUrl)) problems.push('DATABASE_URL points at localhost');
  return problems;
}