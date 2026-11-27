// Prices shown on the Plus page.

/**
 * "$1.67 a month" for the yearly plan: the plan's own price text (as the App Store wrote it, so the same
 * symbol and separators) with the monthly amount swapped in, rounded to the nearest cent.
 */
export function perMonth(p: { price?: string; amount?: number }) {
  if (!p.amount || !p.price) return '';
  const m = p.price.match(/\d(?:[\d\s\u00a0\u202f.,']*\d)?/);
  if (!m) return '';
  const dec = m[0].match(/[.,](\d{1,2})$/);
  const digits = dec ? dec[1].length : 0;
  const v = Math.round((p.amount / 12) * 10 ** digits) / 10 ** digits;
  const num = digits ? v.toFixed(digits).replace('.', dec![0][0]) : String(Math.round(p.amount / 12));
  return p.price.replace(m[0], num);
}
