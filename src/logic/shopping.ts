// The shopping list: what's running low, as text to share, with a link to find each product to buy.
// The link is a plain web search for the product's name (shops near you come first wherever you are);
// nothing is sent anywhere until the person taps it.
import { tr } from '@/i18n';

/** A shopping search for the product, which the browser shows for your country. */
export const buyUrl = (name: string) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(name.trim())}`;

type ShopLite = { id: string; name: string; countries: string[]; search: string };
export type BuyPick = { url: string; shop: string | null; affiliate: boolean };

/**
 * Where "Buy" goes, best first: the shop the person chose in Profile; the shop this product came from when it
 * delivers to their country; the first shop for their country (Amazon's local store, regional shops); else a
 * plain shopping search. Links carry only our affiliate tag, never anything about the person.
 */
export function pickBuy(
  name: string,
  r?: { buy?: string; shop?: string; buyCountries?: string },
  o: { shops?: ShopLite[]; country?: string; prefer?: string } = {},
): BuyPick {
  const shops = o.shops ?? [];
  const country = (o.country ?? '').toUpperCase();
  const search = (s: ShopLite): BuyPick => ({ url: s.search.replace('{q}', encodeURIComponent(name.trim())), shop: s.name, affiliate: true });
  const chosen = o.prefer && o.prefer !== 'auto' ? shops.find((s) => s.id === o.prefer) : undefined;
  if (chosen) return search(chosen);
  const where = (r?.buyCountries ?? '').split(',').filter(Boolean);
  if (r?.buy?.startsWith('https://') && (!where.length || !country || where.includes(country)))
    return { url: r.buy, shop: r.shop || null, affiliate: true };
  const local = country ? shops.find((s) => s.countries.includes(country)) : undefined;
  if (local) return search(local);
  return { url: buyUrl(name), shop: null, affiliate: false };
}

/** Just the link (see pickBuy). */
export const buyLink = (name: string, r?: { buy?: string; shop?: string; buyCountries?: string }, o?: Parameters<typeof pickBuy>[2]) =>
  pickBuy(name, r, o).url;

/** The list as plain text, for Messages, Notes or a friend picking things up. */
export function shoppingText(items: { name: string; left: number | null; finished: boolean }[]) {
  if (!items.length) return '';
  const lines = items.map((x) => `• ${x.name}${x.finished ? ' (finished)' : x.left != null ? tr(' (~{left} days left)', { left: x.left }) : ''}`);
  return `${tr('Daily Ritual shopping list')}\n${lines.join('\n')}`;
}
