// Early-access sign-ups. Stores to Upstash Redis when its two env vars are set.
// Without them it answers 503 and the page says nothing was saved, so nobody
// is ever told they are on a list they are not on.
const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const ipOf = (request) => (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function redis(commands) {
  const res = await fetch(`${url()}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}` },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  const rows = await res.json();
  const failed = rows.find((r) => r.error);
  if (failed) throw new Error(failed.error);
  return rows.map((r) => r.result);
}

// Adds one to today's form-open count. The count holds a date and a form name, nothing about the visitor.
async function countOpen(request, source) {
  if (!url() || !token()) return reply(503, { error: 'not_configured' });
  try {
    const key = `ogi:rate-open:${ipOf(request)}`;
    const [hits] = await redis([['INCR', key], ['EXPIRE', key, 3600, 'NX']]);
    if (hits > 20) return reply(429, { error: 'rate' });
    await redis([['HINCRBY', 'ogi:opens', `${new Date().toISOString().slice(0, 10)}:${source}`, 1]]);
  } catch (err) {
    console.error('access: open count failed', err.message);
    return reply(502, { error: 'store' });
  }
  return reply(200, { ok: true });
}

export async function POST(request) {
  const raw = await request.text();
  if (raw.length > 4000) return reply(413, { error: 'too_long' });
  let body;
  try { body = JSON.parse(raw); } catch { return reply(400, { error: 'bad_request' }); }
  if (!body || typeof body !== 'object') return reply(400, { error: 'bad_request' });

  const source = body.source === 'mk1' ? 'mk1' : 'access';
  if (body.event === 'open') return countOpen(request, source);

  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'email' });
  if (body.website) return reply(200, { ok: true }); // honeypot: only bots fill it
  if (!url() || !token()) return reply(503, { error: 'not_configured' });

  const lead = {
    goal: String(body.goal || '').trim().slice(0, 500),
    source,
    at: new Date().toISOString(),
  };
  try {
    const key = `ogi:rate:${ipOf(request)}`;
    const [hits] = await redis([['INCR', key], ['EXPIRE', key, 3600, 'NX']]);
    if (hits > 10) return reply(429, { error: 'rate' });
    await redis([['HSET', 'ogi:leads', `${lead.source}:${email}`, JSON.stringify(lead)]]);
  } catch (err) {
    console.error('access: store failed', err.message);
    return reply(502, { error: 'store' });
  }
  return reply(200, { ok: true });
}

// Vercel Cron calls this once a day (see vercel.json). Upstash deletes a free
// database after about 30 days without requests, and this check prevents that.
// The time of the last good run is in ogi:last-check.
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return reply(401, { error: 'unauthorized' });
  if (!url() || !token()) return reply(503, { error: 'not_configured' });
  try {
    const [leads] = await redis([['HLEN', 'ogi:leads'], ['SET', 'ogi:last-check', new Date().toISOString()]]);
    return reply(200, { ok: true, leads });
  } catch (err) {
    console.error('access: daily check failed', err.message);
    return reply(502, { error: 'store' });
  }
}
