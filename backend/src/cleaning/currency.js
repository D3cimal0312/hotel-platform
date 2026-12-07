const SUPPORTED = new Set(['INR', 'USD']);

// Converts an amount to rupees. Bad input throws a RangeError instead of
// returning a number that looks fine but is silently wrong.
export function toInr(amount, currency, rate) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    throw new RangeError('Amount must be a non-negative number');
  }
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    throw new RangeError('Exchange rate must be a positive number');
  }
  const code = typeof currency === 'string' ? currency.toUpperCase() : '';
  if (!SUPPORTED.has(code)) throw new RangeError(`Unsupported currency: ${currency}`);
  if (code === 'INR') return amount;
  return Math.round(amount * rate * 100) / 100;
}
