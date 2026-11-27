// One product by its barcode, from Open Beauty Facts (an open cosmetics database). Only the barcode is
// sent. Gives the name, photo, ingredient list and category.
import { displayName, type FoundProduct } from './search';

export type ProductDetail = FoundProduct & { ingredients: string; category: string };

type Raw = {
  code?: string;
  product_name?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_url?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  categories_tags?: string[];
};

const FIELDS = 'code,product_name,brands,quantity,image_front_small_url,image_front_url,ingredients_text,ingredients_text_en,categories_tags';

/** The most specific English category, e.g. "en:face-creams" → "face-creams". */
export const categoryOf = (tags?: string[]) =>
  (tags ?? []).filter((t) => t.startsWith('en:')).map((t) => t.slice(3)).pop() ?? '';

export function detailFrom(r: Raw): ProductDetail | null {
  if (!r.product_name?.trim()) return null;
  const small = r.image_front_small_url?.startsWith('https://') ? r.image_front_small_url : null;
  return {
    code: r.code ?? '',
    name: displayName(r.brands ?? '', r.product_name).slice(0, 80),
    brand: (r.brands ?? '').split(',')[0].trim(),
    quantity: (r.quantity ?? '').trim(),
    image: small,
    imageLarge: r.image_front_url?.startsWith('https://') ? r.image_front_url : small,
    ingredients: (r.ingredients_text_en || r.ingredients_text || '').trim().slice(0, 4000),
    category: categoryOf(r.categories_tags),
  };
}

/** Null when the barcode isn't in the database (or there's no connection). */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<ProductDetail | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 8) return null;
  try {
    const res = await fetch(`https://world.openbeautyfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}`, {
      signal,
      headers: { 'User-Agent': 'DailyRitual/1.0 (iOS app)' },
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { status?: number; product?: Raw };
    return j.status === 1 && j.product ? detailFrom({ ...j.product, code: clean }) : null;
  } catch {
    return null;
  }
}
