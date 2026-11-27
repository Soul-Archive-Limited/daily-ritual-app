import { Directory, File, Paths } from 'expo-file-system';
import { canLiftSubject, liftSubject } from 'subject-lift';

/** Product photos live only on the phone, in Documents/products. Records store just the file name. */
const dir = () => {
  const d = new Directory(Paths.document, 'products');
  if (!d.exists) d.create({ intermediates: true });
  return d;
};

/** The product photo's file, or null if it isn't on this phone. */
export const photoUri = (name?: string | null) => {
  if (!name) return null;
  const f = new File(dir(), name);
  return f.exists ? f.uri : null;
};

export function deletePhoto(name?: string | null) {
  if (!name) return;
  try {
    const f = new File(dir(), name);
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}

/** Cut the product out of a photo (iOS subject lifting) and keep it. Returns the stored file name. */
export async function saveProductPhoto(productId: string, sourceUri: string) {
  const base = `${productId}-${Date.now()}`;
  const path = new File(dir(), base).uri.replace(/^file:\/\//, '');
  if (canLiftSubject()) {
    const out = await liftSubject(sourceUri, decodeURIComponent(path), 1024);
    return { name: out.uri.split('/').pop()!, cut: out.cut };
  }
  // Old build without the module: keep the photo as it is.
  const dest = new File(dir(), `${base}.jpg`);
  new File(sourceUri).copy(dest);
  return { name: dest.name, cut: false };
}

/**
 * Keep the photo of a product picked from search: download the bigger image, cut the product out onto a
 * transparent background (like a shop's product photo), and store it. Null if the download fails.
 */
export async function saveProductPhotoFromUrl(productId: string, url: string) {
  try {
    const tmp = new File(Paths.cache, `pick-${Date.now()}.jpg`);
    const downloaded = await File.downloadFileAsync(url, tmp);
    const uri = typeof downloaded === 'string' ? downloaded : tmp.uri;
    const out = await saveProductPhoto(productId, uri);
    try {
      if (tmp.exists) tmp.delete();
    } catch {
      // Cache is cleared by iOS anyway.
    }
    return out;
  } catch {
    return null;
  }
}

/** Re-cut a photo that still has its background (taken before subject lifting, or it failed then). */
export async function cleanUpProductPhoto(productId: string, name: string) {
  const uri = photoUri(name);
  if (!uri || !canLiftSubject()) return null;
  const out = await saveProductPhoto(productId, uri);
  return out.cut ? out : null;
}
