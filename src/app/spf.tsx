import { Redirect } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useStore } from '@/data/store';

/** dailyritual://spf — from Siri or Shortcuts: logs a sunscreen reapply, then shows Today. */
export default function ReappliedSpf() {
  const s = useStore();
  const done = useRef(false);
  useEffect(() => {
    if (!s || done.current) return;
    done.current = true;
    // Logs it and shows its own note with Undo.
    s.logReapply();
  }, [s]);
  return s ? <Redirect href="/" /> : null;
}
