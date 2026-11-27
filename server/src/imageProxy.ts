// Shop photos go through this server, so showing a product photo never tells a shop (or its image host)
// that someone is looking: the phone only talks to us, and we fetch the photo without any personal data.
// Only links our own search handed out are served (signed with SESSION_SECRET), so this isn't an open proxy.
import type { Context } from 'hono';

import type { AppEnv, Bindings } from './env';

const enc = new TextEncoder();
const MAX_BYTES = 6 * 1024 * 1024;

async function sign(env: Bindings, url: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`img:${url}`)));
  return btoa(String.fromCharCode(...mac.slice(0, 18)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/** A shop photo URL → our own address for it (other values are returned unchanged). */
export async function proxied(env: Bindings, origin: string, img: string) {
  if (!/^https?:\/\//.test(img)) return img;
  return `${origin}/products/img/${await sign(env, img)}?u=${encodeURIComponent(img)}`;
}

/** GET /products/img/:sig?u=… : the photo, cached at Cloudflare for 30 days. */
export async function serveImage(c: Context<AppEnv>) {
  const url = c.req.query('u') ?? '';
  const sig = c.req.param('sig') ?? '';
  if (!/^https?:\/\//.test(url) || url.length > 2000 || sig !== (await sign(c.env, url))) return c.body(null, 404);

  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(c.req.url);
  if (hit) return hit;

  // No cookies, referrer or client details: just the photo.
  const res = await fetch(url, { headers: { Accept: 'image/*', 'User-Agent': 'DailyRitual-images/1.0' }, redirect: 'follow' });
  const type = res.headers.get('Content-Type') ?? '';
  const size = Number(res.headers.get('Content-Length') ?? 0);
  if (!res.ok || !type.startsWith('image/') || size > MAX_BYTES) return c.body(null, 404);
  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return c.body(null, 404);

  const out = new Response(body, {
    headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=2592000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
  c.executionCtx.waitUntil(cache.put(c.req.url, out.clone()));
  return out;
}
