// Prints form opens by day and the sign-up total. Reads only, and prints no email address.
const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
const res = await fetch(`${url}/pipeline`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: JSON.stringify([['HGETALL', 'ogi:opens'], ['HLEN', 'ogi:leads']]),
  signal: AbortSignal.timeout(10000),
});
if (!res.ok) throw new Error(`redis ${res.status}`);
const [{ result: opens }, { result: leads }] = await res.json();
const days = [];
for (let i = 0; i < opens.length; i += 2) days.push([opens[i], Number(opens[i + 1])]);
for (const [day, n] of days.sort()) console.log(day, n);
console.log('form opens', days.reduce((sum, [, n]) => sum + n, 0));
console.log('sign-ups', leads);
