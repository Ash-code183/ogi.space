// Every Helix number in the paper, plus how much the ranking depends on the inputs.
import { HELIX, HELIX_PROMPTS, applyPrompts, pStar, closeness, contribution } from '../engine.js';
const f = (x, d = 3) => x.toFixed(d);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const after = applyPrompts(HELIX, HELIX_PROMPTS, new Set(['cto', 'vpe', 'gtm']));
const target = HELIX.map((p) => p.target);
const literal = (t) => { const g = (q) => sum(q.map((p) => p.n * p.w)) * sum(q.map((p) => p.s)); return g(t) / g(target); };
const geometric = (t) => Math.exp(sum(t.map((p) => Math.log(closeness(p)))) / t.length);
for (const [label, t] of [['before', HELIX], ['after', after]]) {
  console.log(label, 'sum', f(sum(t.map(contribution))), 'P*', f(pStar(t)), 'eq8 as written', f(literal(t)), 'geometric', f(geometric(t)), 'weakest', f(Math.min(...t.map(closeness))));
  console.log('  closeness', t.map((p) => `${p.name} ${f(closeness(p), 2)}`).join(', '));
}
const lift = (t, ids) => t.map((p, i) => (ids.includes(i) ? { ...p, n: Math.max(p.n, p.target.n), w: Math.max(p.w, p.target.w) } : p));
const gains = (t) => t.map((_, i) => pStar(lift(t, [i])) - pStar(t));
console.log('gain if needs and wants reach target', gains(HELIX).map((g, i) => `${HELIX[i].name} ${f(g)}`).join(', '));
const triples = [];
for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) for (let c = b + 1; c < 7; c++) triples.push([pStar(lift(HELIX, [a, b, c])), [a, b, c].map((i) => HELIX[i].name).join('+')]);
triples.sort((x, y) => y[0] - x[0]);
console.log('best sets of three', triples.slice(0, 4).map(([p, n]) => `${n} ${f(p)}`).join(', '), 'of', triples.length);
let seed = 7;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const N = 20000, ps = [], top = Array(7).fill(0); let both = 0;
for (let k = 0; k < N; k++) {
  const t = HELIX.map((p) => { const q = { ...p }; for (const key of ['n', 'w', 's']) q[key] = Math.min(1, Math.max(0, p[key] + (random() - 0.5) * 0.2)); return q; });
  ps.push(pStar(t));
  const first = gains(t).map((g, i) => [g, i]).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([, i]) => i);
  first.forEach((i) => top[i]++); if (first.includes(1) && first.includes(2)) both++;
}
ps.sort((a, b) => a - b);
console.log('inputs off by up to 0.1: P* 95% range', f(ps[N * 0.025]), f(ps[N * 0.975]), '| CTO and VP Eng both in top three', f(both / N, 4), '| in top three', HELIX.map((p, i) => `${p.name} ${f(top[i] / N, 2)}`).join(', '));
