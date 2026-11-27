import { useSyncExternalStore } from 'react';

// "Try the setup again" from Profile: the setup screens open as a preview. Nothing is saved, and the
// last step brings you back to Today with your routine as it was.
let on = false;
const subs = new Set<() => void>();

export function setSetupPreview(v: boolean) {
  if (on === v) return;
  on = v;
  subs.forEach((f) => f());
}

export const isSetupPreview = () => on;

export function useSetupPreview() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => on,
  );
}
