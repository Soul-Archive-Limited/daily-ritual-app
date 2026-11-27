// Where people can buy: Amazon's store for each country and regional shops (Nykaa, YesStyle, …), each with
// our affiliate tag. Set in the SHOPS variable (wrangler.jsonc or the dashboard) as JSON, so a new tag or
// shop needs no app update:
//   { "amazon": { "amazon.in": "tag-21", "amazon.co.uk": "tag-21" },
//     "shops": [{ "id": "nykaa", "name": "Nykaa", "countries": ["IN"], "search": "https://…{q}…" }] }
// `search` is the shop's search page wrapped in its affiliate link, with {q} where the product name goes.
// Links carry only the tag (who referred), never anything about the person.

/** Amazon's store for each country it sells in. */
export const AMAZON: Record<string, string> = {
  US: 'amazon.com', CA: 'amazon.ca', MX: 'amazon.com.mx', BR: 'amazon.com.br',
  GB: 'amazon.co.uk', IE: 'amazon.co.uk', DE: 'amazon.de', AT: 'amazon.de', CH: 'amazon.de', FR: 'amazon.fr',
  BE: 'amazon.com.be', NL: 'amazon.nl', IT: 'amazon.it', ES: 'amazon.es', PT: 'amazon.es', PL: 'amazon.pl',
  SE: 'amazon.se', TR: 'amazon.com.tr', AE: 'amazon.ae', SA: 'amazon.sa', EG: 'amazon.eg',
  IN: 'amazon.in', JP: 'amazon.co.jp', SG: 'amazon.sg', AU: 'amazon.com.au',
};

export type Shop = { id: string; name: string; countries: string[]; search: string };

type Config = { amazon?: Record<string, string>; shops?: Shop[] };

const safeTag = (t: string) => /^[\w-]{3,40}$/.test(t);

/** Every configured shop, with the countries it serves and its search link. Empty until tags are set. */
export function shops(raw: string | undefined): Shop[] {
  let cfg: Config = {};
  try {
    cfg = JSON.parse(raw || '{}') as Config;
  } catch {
    return [];
  }
  const out: Shop[] = [];
  for (const [domain, tag] of Object.entries(cfg.amazon ?? {})) {
    if (!safeTag(tag) || !Object.values(AMAZON).includes(domain)) continue;
    const countries = Object.entries(AMAZON)
      .filter(([, d]) => d === domain)
      .map(([c]) => c);
    out.push({ id: `amazon-${countries[0].toLowerCase()}`, name: `Amazon (${domain.replace(/^amazon\./, '')})`, countries, search: `https://www.${domain}/s?k={q}&tag=${tag}` });
  }
  for (const s of cfg.shops ?? []) {
    if (!/^[\w-]{2,30}$/.test(s.id) || !s.name || !s.search?.startsWith('https://') || !s.search.includes('{q}')) continue;
    out.push({ id: s.id, name: String(s.name).slice(0, 40), countries: (s.countries ?? []).map((c) => String(c).toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)), search: s.search });
  }
  return out;
}
