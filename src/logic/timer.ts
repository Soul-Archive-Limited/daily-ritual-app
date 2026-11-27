// Step timers for the guided routine.

/** A timer only when the step says how long, e.g. "2 minutes" or "20–30 seconds" (the longer end). */
export function stepSeconds(note: string): number | null {
  const m = note.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*(seconds?|secs?|minutes?|mins?)\b/i);
  if (!m) return null;
  const n = Number(m[2] ?? m[1]);
  return /^m/i.test(m[3]) ? n * 60 : n;
}
