import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

/** Something tapped on the watch. */
export type WatchAction =
  | { action: 'tick'; id: string; day: string }
  | { action: 'water'; ml: number; day: string }
  | { action: 'spf'; day: string };

type WatchLinkNative = {
  isAvailable(): boolean;
  update(json: string): void;
  pending(): WatchAction[];
  addListener(event: 'onAction', fn: (a: WatchAction) => void): EventSubscription;
};

// Optional so the app still runs in a build made before the watch app existed.
const Native = requireOptionalNativeModule<WatchLinkNative>('WatchLink');

export const watchLinkAvailable = () => !!Native;
export const watchPaired = () => !!Native?.isAvailable();

/** Send today's summary to the watch (it keeps only the latest). */
export function sendToWatch(summary: object) {
  Native?.update(JSON.stringify(summary));
}

/** Listen for taps on the watch; also hands over any that came in before. */
export function onWatchAction(fn: (a: WatchAction) => void) {
  if (!Native) return () => {};
  for (const a of Native.pending()) fn(a);
  const sub = Native.addListener('onAction', fn);
  return () => sub.remove();
}
