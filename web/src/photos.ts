// The app's own step and routine photos, shared with the website (same files, same matching rules).
import { photoIndex, stepKind, type StepKind } from '@/logic/stepKind';

const stepFiles = import.meta.glob('../../assets/images/steps/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const ritualFiles = import.meta.glob('../../assets/images/rituals/{am,pm,health}.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const BY_KIND: Partial<Record<StepKind, string[]>> = {};
for (const [path, url] of Object.entries(stepFiles).sort(([a], [b]) => (a < b ? -1 : 1))) {
  const kind = path.split('/').pop()!.replace(/-\d+\.jpg$/, '') as StepKind;
  (BY_KIND[kind] ??= []).push(url);
}

type StepLike = { id: string; name: string; product?: string; type?: string; slot?: string };

/** The same photo the iPhone app shows for this step on this day. */
export function stepPhotoUrl(step: StepLike, day: string, among?: StepLike[]) {
  const set = BY_KIND[stepKind(step)] ?? [];
  return set.length ? set[photoIndex(step, day, set.length, among)] : undefined;
}

/** A routine's cover photo. */
export const ritualPhoto = (slot: 'am' | 'pm' | 'health') =>
  Object.entries(ritualFiles).find(([p]) => p.endsWith(`/${slot}.jpg`))?.[1];

/** One photo of a kind, for illustrations (the landing page phones). */
export const kindPhoto = (kind: StepKind, n = 0) => {
  const set = BY_KIND[kind] ?? [];
  return set.length ? set[n % set.length] : undefined;
};
