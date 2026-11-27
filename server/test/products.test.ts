import { beforeAll, describe, expect, it } from 'vitest';
import { ftsQuery } from '../src/products';
import { call, testEnv } from './helpers';

type Res = { products: { code: string; name: string; brand: string; quantity: string; img: string }[]; updated: string | null; used: string | null };
const search = async (q: string, country = '') =>
  (await (await call(`/products/search?q=${encodeURIComponent(q)}&country=${country}`)).json()) as Res;

beforeAll(async () => {
  const db = testEnv.DB;
  await db.batch([
    db.prepare('DELETE FROM products'),
    db.prepare(
      `INSERT INTO products (code,name,brand,quantity,img,countries,curated) VALUES
       ('1','Moisturising Cream','CeraVe','454 g','300/000/000/1/front_en.3','france,united-states',0),
       ('2','Moisturizing Cream','CeraVe','340 g','','india',0),
       ('3','Crème Hydratante','Avène','50 ml','','france',0),
       ('cur-x','Minimalist SPF 50 Sunscreen','','','','in',1),
       ('4','Hydrating Cleanser','CeraVe','236 ml','','',0),
       ('5','AM Facial Moisturizing Lotion SPF 30','CeraVe','89 ml','','united-states',0),
       ('6','AM Facial Moisturizing Lotion SPF 30','CeraVe','52 ml','500/000/000/6/front_en.2','',0),
       ('7','Cerave Gentle Foaming Cleanser','','','','',0),
       ('8','CeraVe Moisturising Lotion','CeraVe','236 ml','','',0)`,
    ),
    db.prepare(
      `INSERT INTO products (code,name,brand,quantity,img,countries,curated,shop,link) VALUES
       ('9','Lip Sleeping Mask','LANEIGE','20 g','https://img.example-shop.com/laneige.jpg','',0,'YesStyle','https://www.awin1.com/cread.php?p=9')`,
    ),
    db.prepare("INSERT INTO products_fts(products_fts) VALUES('rebuild')"),
    db.prepare("INSERT OR REPLACE INTO catalog_meta (k,v) VALUES ('updated','2026-11-01T00:00:00Z')"),
  ]);
});

describe('product search', () => {

  it('finds by prefix of brand and name, accents ignored', async () => {
    const r = await search('cerav mois');
    const codes = r.products.map((p) => p.code);
    expect(codes).toEqual(expect.arrayContaining(['1', '2']));
    expect(codes).not.toContain('4');
    expect(r.updated).toBe('2026-11-01T00:00:00Z');
    expect((await search('creme hydra')).products[0].code).toBe('3');
  });
  it('ranks what is sold in your country, and curated picks for your region, first', async () => {
    expect((await search('cerave moisturi', 'IN')).products[0].code).toBe('2');
    expect((await search('sunscreen spf', 'IN')).products[0].code).toBe('cur-x');
  });
  it('treats punctuation and quotes as plain text', async () => {
    expect(ftsQuery('"); DROP TABLE products; --')).toBe('"drop"* "table"* "products"*');
    expect(ftsQuery('!!!')).toBeNull();
    const res = await call('/products/search?q=%22%20OR%20*');
    expect(res.status).toBe(200);
  });
  it('needs at least two letters', async () => {
    expect((await search('c')).products).toEqual([]);
  });
  it('forgives typos, split brand names and filler words', async () => {
    const r = await search('cera ve moistuising cream with sunscreen');
    expect(r.products[0].name).toBe('AM Facial Moisturizing Lotion SPF 30');
    expect(r.used).toContain('cerave');
    expect(r.used).toContain('moistur');
    expect((await search('cerave clenser')).products.map((p) => p.code)).toContain('4');
  });
  it('lists one product once and lends it a photo from another size', async () => {
    const r = await search('cerave spf');
    const am = r.products.filter((p) => p.name.startsWith('AM Facial'));
    expect(am).toHaveLength(1);
    expect(am[0].img).not.toBe('');
  });
  it('says nothing changed when the words were found as typed', async () => {
    expect((await search('cerave')).used).toBeNull();
  });
});

describe('shop photos', () => {
  it('are served through our server with a signed link, never the shop address', async () => {
    const res = await search('laneige lip');
    const p = res.products.find((x) => x.code === '9') as Res['products'][number] & { shop: string; link: string };
    expect(p.shop).toBe('YesStyle');
    expect(p.link).toBe('https://www.awin1.com/cread.php?p=9');
    expect(p.img).toMatch(/\/products\/img\/[\w-]+\?u=https%3A%2F%2Fimg\.example-shop\.com%2Flaneige\.jpg$/);
    const path = p.img.slice(p.img.indexOf('/products/img/'));
    // A changed address or signature is refused, so nobody can use it as an open proxy.
    expect((await call(path.replace('laneige', 'other'))).status).toBe(404);
    expect((await call('/products/img/abc?u=' + encodeURIComponent('https://evil.example/x.jpg'))).status).toBe(404);
  });
});

describe('shops by country', () => {
  it('builds Amazon links per store with our tag, and keeps only safe regional shops', async () => {
    const { shops } = await import('../src/shops');
    const list = shops(
      JSON.stringify({
        amazon: { 'amazon.in': 'soul-21', 'amazon.co.uk': 'bad tag!', 'evil.com': 'x-21' },
        shops: [
          { id: 'nykaa', name: 'Nykaa', countries: ['in'], search: 'https://example.com/s?q={q}' },
          { id: 'bad', name: 'Bad', countries: ['IN'], search: 'http://example.com/{q}' },
        ],
      }),
    );
    expect(list.map((s) => s.id)).toEqual(['amazon-in', 'nykaa']);
    expect(list[0].search).toBe('https://www.amazon.in/s?k={q}&tag=soul-21');
    expect(list[1].countries).toEqual(['IN']);
    expect(shops('not json')).toEqual([]);
    expect(shops(undefined)).toEqual([]);
  });
});
