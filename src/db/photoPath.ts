/** Photo folders in Documents that a backup carries: skin check-ins and product photos. */
export const PHOTO_DIRS = ['checkins', 'products'] as const;

/**
 * Where a backup's photo goes: [folder, file name], or null if the path isn't a plain file name in one
 * of the photo folders. A backup file can't write anywhere else on the phone.
 */
export function photoTarget(path: string): [string, string] | null {
  const parts = path.split('/');
  if (parts.length !== 2) return null;
  const [folder, name] = parts;
  if (!(PHOTO_DIRS as readonly string[]).includes(folder)) return null;
  if (!name || name.startsWith('.') || !/^[\w.-]+$/.test(name)) return null;
  return [folder, name];
}
