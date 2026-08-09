/**
 * Tiny relative-time formatter.
 *
 * Replaces `date-fns`'s `formatDistanceToNow` in chunks where that is the only
 * date-fns usage, so the library no longer ships with those page bundles.
 * Output mirrors the "x minutes ago" style we used before.
 */
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 1000 * 60 * 60 * 24 * 365],
  ['month', 1000 * 60 * 60 * 24 * 30],
  ['day', 1000 * 60 * 60 * 24],
  ['hour', 1000 * 60 * 60],
  ['minute', 1000 * 60],
];

export const formatRelativeTime = (input: string | number | Date): string => {
  const date = input instanceof Date ? input : new Date(input);
  const ms = date.getTime();
  if (!Number.isFinite(ms)) return '';

  const diff = Date.now() - ms;
  const abs = Math.abs(diff);
  if (abs < 60 * 1000) return 'less than a minute ago';

  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, unitMs] of UNITS) {
    if (abs >= unitMs) {
      const value = Math.round(diff / unitMs);
      return rtf.format(-value, unit);
    }
  }
  return 'less than a minute ago';
};
