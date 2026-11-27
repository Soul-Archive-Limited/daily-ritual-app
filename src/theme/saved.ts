// Where the chosen theme lives on this device: a tiny file read synchronously before anything
// draws, so the app starts straight in its theme. No other imports, so the tokens can use it.
type FS = typeof import('expo-file-system');
let fs: FS | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  fs = require('expo-file-system') as FS;
} catch {
  fs = null;
}

const file = () => (fs ? new fs.File(fs.Paths.document, 'theme.json') : null);

export function readSavedTheme(): string | null {
  try {
    const f = file();
    if (!f?.exists) return null;
    return (JSON.parse(f.textSync()) as { id?: string }).id ?? null;
  } catch {
    return null;
  }
}

export function writeSavedTheme(id: string | null) {
  try {
    const f = file();
    if (!f) return;
    if (id == null) {
      if (f.exists) f.delete();
      return;
    }
    if (!f.exists) f.create();
    f.writeSync(JSON.stringify({ id }));
  } catch {
    // Not saved: the app stays in its current theme.
  }
}
