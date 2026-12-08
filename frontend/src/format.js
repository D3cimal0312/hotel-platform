const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const formatInr = (amount) => inr.format(amount);

export const STATUS_LABELS = {
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  cancelled: 'Cancelled',
};

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;