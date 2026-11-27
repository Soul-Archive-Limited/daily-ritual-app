// Date keys are local calendar days "YYYY-MM-DD" (same as the web app).
import { locale, tr } from '@/i18n';

const pad = (n: number) => String(n).padStart(2, '0');

export const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayKey = () => keyOf(new Date());

export const addDays = (k: string, n: number) => {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};

export const diffDays = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5);

/** Short weekday names, Sunday first, in the app's language (7 January 2024 was a Sunday). */
export const WD = Array.from({ length: 7 }, (_, i) => {
  const w = new Date(2024, 0, 7 + i).toLocaleDateString(locale(), { weekday: 'short' }).replace(/\.$/, '');
  return w.charAt(0).toUpperCase() + w.slice(1);
});

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 5 ? tr('Late night') : h < 12 ? tr('Good morning') : h < 17 ? tr('Good afternoon') : tr('Good evening');
}
