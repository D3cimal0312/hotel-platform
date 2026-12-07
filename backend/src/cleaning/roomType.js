// Every hotel spells its room types differently. This maps the aliases we know
// about onto the four names the database allows.
const RULES = [
  ['Suite', ['suite', 'exec', 'executive']],
  ['Deluxe', ['deluxe', 'dlx']],
  ['Superior', ['superior', 'sup']],
  ['Standard', ['standard', 'classic']],
];

// Returns one of Standard/Superior/Deluxe/Suite, or null when the value is not
// recognised so the caller can decide what to do rather than guessing.
export function normalizeRoomType(input) {
  if (typeof input !== 'string') return null;
  const words = new Set(input.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean));
  if (words.size === 0) return null;
  for (const [canonical, aliases] of RULES) {
    if (aliases.some((alias) => words.has(alias))) return canonical;
  }
  return null;
}
