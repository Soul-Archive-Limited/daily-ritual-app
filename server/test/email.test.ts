import { describe, expect, it } from 'vitest';
import { checkEmailCode, CODE_TTL, MAX_TRIES, startEmailCode } from '../src/emailAuth';
import { call, freshIp, sentCodes, testEnv } from './helpers';

const addr = () => `user-${crypto.randomUUID()}@example.com`;
const start = (email: string) => call('/auth/email/start', { method: 'POST', json: { email } });
const verify = (email: string, code: string) => call('/auth/email/verify', { method: 'POST', json: { email, code } });

describe('email sign-in', () => {
  it('sends a code and signs in with it, once', async () => {
    const email = addr();
    expect((await start(email)).status).toBe(200);
    const code = sentCodes.get(email)!;
    expect(code).toMatch(/^\d{6}$/);
    const res = await verify(email, code);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { token: string; user: { id: string; email: string } };
    expect(body.user.email).toBe(email);
    expect(body.token.length).toBeGreaterThan(20);
    // A used code can't be used again.
    expect((await verify(email, code)).status).toBe(401);
  });

  it('the same address always lands in the same account, whatever the capitals', async () => {
    const email = addr();
    await start(email);
    const a = (await (await verify(email, sentCodes.get(email)!)).json()) as { user: { id: string } };
    await testEnv.DB.prepare('UPDATE email_codes SET sent_at = 0').run();
    await start(email.toUpperCase());
    const b = (await (await verify(` ${email.toUpperCase()} `, sentCodes.get(email)!)).json()) as { user: { id: string } };
    expect(b.user.id).toBe(a.user.id);
  });

  it('a wrong code fails and uses up tries', async () => {
    const email = addr();
    await start(email);
    const right = sentCodes.get(email)!;
    const wrong = right === '000000' ? '111111' : '000000';
    for (let i = 0; i < MAX_TRIES; i++) expect((await verify(email, wrong)).status).toBe(401);
    // Out of tries: even the right code no longer works.
    expect((await verify(email, right)).status).toBe(401);
  });

  it('codes expire', async () => {
    const email = addr();
    await startEmailCode(testEnv, email, async (_e, to, code) => void sentCodes.set(to, code), 1_000);
    expect(await checkEmailCode(testEnv, email, sentCodes.get(email)!, 1_000 + CODE_TTL + 1)).toBe(false);
  });

  it('waits before sending another code to the same address', async () => {
    const email = addr();
    expect((await start(email)).status).toBe(200);
    expect((await start(email)).status).toBe(429);
  });

  it('rejects things that are not email addresses, and never says whether an account exists', async () => {
    expect((await start('not-an-email')).status).toBe(400);
    const res = await call('/auth/email/start', { method: 'POST', json: { email: addr() }, ip: freshIp() });
    expect(await res.json()).toEqual({ ok: true });
  });
});
