import { addDays } from './dates.js';

// Date ranges for the dashboard. Both ends are inclusive here ("until" is the last day shown);
// the dashboard page adds one day when it calls the API, which excludes its end date.
export function presetRange(name, today) {
  if (name === 'last30') return { from: addDays(today, -29), until: today };
  if (name === 'next30') return { from: today, until: addDays(today, 29) };
  if (name === 'month') {
    const [year, month] = today.split('-').map(Number);
    const nextFirst = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    return { from: `${today.slice(0, 8)}01`, until: addDays(nextFirst, -1) };
  }
  throw new Error(`Unknown range: ${name}`);
}