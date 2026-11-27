// Search results look like a shop's product photos: each picture is cut out on the phone with iOS
// subject lifting (hands, tables and backgrounds go), then kept in the cache so it's done only once.
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { canLiftSubject, liftSubject } from 'subject-lift';

// v2: cut-outs that don't look like one whole product are refused (see SubjectLiftModule), so older,
// raggeder ones are not reused.
const dir = () => {
  const d = new Directory(Paths.cache, 'cutouts-v2');
  if (!d.exists) d.create({ intermediates: true });
  return d;
};

const done = new Map<string, string | null>();
const running = new Map<string, Promise<string | null>>();
// A few at a time, so typing stays smooth.
let active = 0;
const queue: (() => void)[] = [];
const slot = () =>
  new Promise<void>((go) => {
    if (active < 3) {
      active++;
      go();
    } else queue.push(() => (active++, go()));
  });
const release = () => {
  active--;
  queue.shift()?.();
};

const safe = (key: string) => key.replace(/[^a-z0-9_-]/gi, '_').slice(0, 80);

/** The cut-out picture for a product image URL, or null when it can't be cut out (shows the original). */
export function cutoutFor(key: string, url: string): Promise<string | null> {
  if (!canLiftSubject()) return Promise.resolve(null);
  if (done.has(key)) return Promise.resolve(done.get(key)!);
  const cached = new File(dir(), `${safe(key)}.png`);
  if (cached.exists) {
    done.set(key, cached.uri);
    return Promise.resolve(cached.uri);
  }
  const existing = running.get(key);
  if (existing) return existing;
  const job = (async () => {
    await slot();
    const tmp = new File(dir(), `${safe(key)}-src.jpg`);
    try {
      const got = await File.downloadFileAsync(url, tmp, { idempotent: true });
      const src = got.uri;
      const out = await liftSubject(src, decodeURIComponent(new File(dir(), safe(key)).uri.replace(/^file:\/\//, '')), 400);
      const uri = out.cut ? out.uri : null;
      if (!out.cut) {
        // Nothing to lift: drop the plain square so the next look tries the original again.
        try {
          new File(out.uri).delete();
        } catch {}
      }
      done.set(key, uri);
      return uri;
    } catch {
      done.set(key, null);
      return null;
    } finally {
      try {
        if (tmp.exists) tmp.delete();
      } catch {}
      running.delete(key);
      release();
    }
  })();
  running.set(key, job);
  return job;
}

/** The cut-out once it's ready (undefined while working, null if it couldn't be done). */
export function useCutout(key: string, url?: string | null) {
  const [uri, setUri] = useState<string | null | undefined>(() => (done.has(key) ? done.get(key) : undefined));
  useEffect(() => {
    if (!url) return;
    let live = true;
    void cutoutFor(key, url).then((u) => live && setUri(u));
    return () => {
      live = false;
    };
  }, [key, url]);
  return uri;
}
