import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import type { ExportFile } from './import';
import { PHOTO_DIRS, photoTarget } from './photoPath';

/** Let the person pick a backup file. Null when they cancel; throws when the file isn't a backup. */
export async function pickBackup(): Promise<ExportFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (res.canceled) return null;
  const data = JSON.parse(new File(res.assets[0].uri).textSync()) as ExportFile;
  if (!data?.app?.config?.steps) throw new Error('That file isn’t a Daily Ritual backup.');
  return data;
}

/** Every photo the app keeps, as `folder/name` → base64, plus how many bytes they are on disk. */
export async function collectPhotos(): Promise<{ files: Record<string, string>; count: number; bytes: number }> {
  const files: Record<string, string> = {};
  let bytes = 0;
  for (const name of PHOTO_DIRS) {
    const d = new Directory(Paths.document, name);
    if (!d.exists) continue;
    for (const f of d.list()) {
      if (!(f instanceof File) || !/\.(jpe?g|png|heic|webp)$/i.test(f.name)) continue;
      files[`${name}/${f.name}`] = await f.base64();
      bytes += f.size ?? 0;
    }
  }
  return { files, count: Object.keys(files).length, bytes };
}

/** How many photos a backup holds. */
export const photoCount = (data: ExportFile) => Object.keys(data.files ?? {}).length;

/**
 * Put a backup's photos back in place. Existing photos with other names are left alone, so an older
 * backup without photos never wipes the ones on this phone. Returns how many were written.
 */
export async function restorePhotos(data: ExportFile) {
  let n = 0;
  for (const [path, b64] of Object.entries(data.files ?? {})) {
    const target = photoTarget(path);
    if (!target) continue;
    const [folder, name] = target;
    const d = new Directory(Paths.document, folder);
    if (!d.exists) d.create({ intermediates: true });
    const f = new File(d, name);
    if (f.exists) f.delete();
    f.create();
    await f.write(b64, { encoding: 'base64' });
    n++;
  }
  return n;
}
