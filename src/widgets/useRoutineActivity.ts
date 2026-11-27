import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import type { RoutineActivityProps } from './RoutineActivity';

type Factory = typeof import('./RoutineActivity').default;
type Instance = ReturnType<Factory['start']>;

/**
 * Keeps a Live Activity for the guided routine in step with the screen: started when the guide opens,
 * updated on every step and timer change, ended when the guide closes. Done on the Lock Screen or in
 * the Dynamic Island calls `onDone`. Does nothing where Live Activities are off or unsupported.
 */
export function useRoutineActivity(props: RoutineActivityProps | null, slot: string, onDone: () => void) {
  const act = useRef<Instance | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  // One activity per open guide; leaving the guide removes it.
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let sub: { remove: () => void } | null = null;
    let alive = true;
    (async () => {
      try {
        const { addUserInteractionListener } = await import('expo-widgets');
        if (!alive) return;
        sub = addUserInteractionListener((e) => {
          if (e.target === 'done') done.current();
        });
      } catch {
        // An older build without the widget extension.
      }
    })();
    return () => {
      alive = false;
      sub?.remove();
      void act.current?.end('immediate').catch(() => {});
      act.current = null;
    };
  }, []);

  const json = props ? JSON.stringify(props) : '';
  useEffect(() => {
    if (Platform.OS !== 'ios' || !json) return;
    const p = JSON.parse(json) as RoutineActivityProps;
    (async () => {
      try {
        const { default: RoutineActivity } = await import('./RoutineActivity');
        if (!act.current) {
          // Pick up one left over from before (the app was closed with the guide open).
          for (const old of RoutineActivity.getInstances()) await old.end('immediate').catch(() => {});
          act.current = RoutineActivity.start(p, `dailyritual:///guide?slot=${slot}`);
        } else if (p.finished) {
          await act.current.end('default', p);
          act.current = null;
        } else {
          await act.current.update(p);
        }
      } catch {
        // Live Activities switched off in Settings, or not supported here: the guide works without.
        act.current = null;
      }
    })();
  }, [json, slot]);
}
