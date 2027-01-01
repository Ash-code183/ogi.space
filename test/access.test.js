import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from '../api/access.js';

const send = (body, raw) => POST(new Request('https://x.test/api/access', { method: 'POST', body: raw ?? JSON.stringify(body), headers: { 'x-forwarded-for': '1.2.3.4' } }));
const clear = () => { delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; };
const configure = () => { process.env.KV_REST_API_URL = 'https://redis.test'; process.env.KV_REST_API_TOKEN = 't'; };

test('never claims success without a store', async () => { clear(); assert.equal((await send({ email: 'a@b.co' })).status, 503); });
test('rejects bad input', async () => {
  assert.equal((await send({ email: 'nope' })).status, 400);
  assert.equal((await send(null, '{')).status, 400);
  assert.equal((await send(null, 'null')).status, 400);
  assert.equal((await send(null, 'x'.repeat(5000))).status, 413);
});
test('stores a lead', async (t) => {
  configure(); const calls = [];
  t.mock.method(globalThis, 'fetch', async (_u, o) => { const c = JSON.parse(o.body); calls.push(c); return Response.json(c.map(() => ({ result: 1 }))); });
  assert.equal((await send({ email: ' A@B.co ', goal: 'x', source: 'mk1' })).status, 200);
  assert.equal(calls[1][0][2], 'mk1:a@b.co');
  clear();
});
test('counts a form open by day and form, and stores no lead', async (t) => {
  clear(); assert.equal((await send({ event: 'open' })).status, 503);
  configure(); const calls = [];
  const m = t.mock.method(globalThis, 'fetch', async (_u, o) => { const c = JSON.parse(o.body); calls.push(...c); return Response.json(c.map(() => ({ result: 1 }))); });
  assert.equal((await send({ event: 'open', source: 'mk1', email: 'a@b.co' })).status, 200);
  assert.deepEqual(calls.at(-1), ['HINCRBY', 'ogi:opens', `${new Date().toISOString().slice(0, 10)}:mk1`, 1]);
  assert.ok(!JSON.stringify(calls).includes('ogi:leads') && !JSON.stringify(calls).includes('a@b.co'));
  assert.ok(!calls.some((c) => c[1].startsWith('ogi:rate:'))); // opens do not use up sign-up tries
  m.mock.mockImplementation(async () => Response.json([{ result: 21 }, { result: 0 }]));
  assert.equal((await send({ event: 'open' })).status, 429);
  m.mock.mockImplementation(async () => new Response('', { status: 500 }));
  t.mock.method(console, 'error', () => {});
  assert.equal((await send({ event: 'open' })).status, 502);
  clear();
});
test('rate limit, store failure and command error are reported', async (t) => {
  configure();
  const m = t.mock.method(globalThis, 'fetch', async () => Response.json([{ result: 11 }, { result: 0 }]));
  assert.equal((await send({ email: 'a@b.co' })).status, 429);
  m.mock.mockImplementation(async () => new Response('', { status: 500 }));
  t.mock.method(console, 'error', () => {});
  assert.equal((await send({ email: 'a@b.co' })).status, 502);
  m.mock.mockImplementation(async () => Response.json([{ error: 'ERR' }]));
  assert.equal((await send({ email: 'a@b.co' })).status, 502);
  clear();
});
test('daily check needs the secret and reports the store', async (t) => {
  const check = (auth) => GET(new Request('https://x.test/api/access', { headers: auth ? { authorization: auth } : {} }));
  clear(); delete process.env.CRON_SECRET;
  assert.equal((await check('Bearer undefined')).status, 401);
  process.env.CRON_SECRET = 's';
  assert.equal((await check()).status, 401);
  assert.equal((await check('Bearer s')).status, 503);
  configure();
  const m = t.mock.method(globalThis, 'fetch', async (_u, o) => { assert.equal(JSON.parse(o.body)[1][1], 'ogi:last-check'); return Response.json([{ result: 3 }, { result: 'OK' }]); });
  assert.deepEqual(await (await check('Bearer s')).json(), { ok: true, leads: 3 });
  t.mock.method(console, 'error', () => {});
  m.mock.mockImplementation(async () => new Response('', { status: 500 }));
  assert.equal((await check('Bearer s')).status, 502);
  delete process.env.CRON_SECRET; clear();
});
