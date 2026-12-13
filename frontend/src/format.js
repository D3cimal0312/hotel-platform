const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

// Rate comes from the backend .env (USD_INR); VITE_USD_INR is an optional build-time override.
let usdInr = Number(import.meta.env.VITE_USD_INR) || 83;

export function setUsdInr(rate) {
  const value = Number(rate);
  if (Number.isFinite(value) && value > 0) usdInr = value;
}

export const getUsdInr = () => usdInr;
export const toUsd = (amountInr) => amountInr / usdInr;
export const formatUsd = (amountInr) => usd.format(toUsd(amountInr));

// Rupee prices are the source of truth; the dollar value is shown alongside them.
export const formatInr = (amount) => `${inr.format(amount)} (≈ ${formatUsd(amount)})`;

export const STATUS_LABELS = {
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  cancelled: 'Cancelled',
};

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
