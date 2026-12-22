// Shared by the two analysis scripts: data loading, logistic regression, bootstrap.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const dir = process.argv[2] ?? '.';
export const REPS = 400;
export const NETWORKS = [['Bitcoin OTC', 'soc-sign-bitcoinotc.csv.gz'], ['Bitcoin Alpha', 'soc-sign-bitcoinalpha.csv.gz']];
let seed = 7;
export const random = () => { // mulberry32, so runs repeat exactly
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function build(file) {
  const edges = gunzipSync(readFileSync(join(dir, file))).toString().trim().split('\n')
    .map((l) => l.split(',').map(Number)).sort((a, b) => a[3] - b[3]);
  const got = new Map(), gave = new Map(), sign = new Map();
  const at = (m, k) => m.get(k) ?? m.set(k, [0, 0]).get(k);
  const rows = [];
  for (const [u, v, rating] of edges) {
    const neg = rating < 0 ? 1 : 0;
    const gu = at(got, u), gv = at(got, v), du = at(gave, u);
    const nu = gu[0] + gu[1], nv = gv[0] + gv[1], given = du[0] + du[1];
    if (nu && nv) {
      rows.push({
        v, y: neg, gap: Math.log(1 + nv) - Math.log(1 + nu),
        h1: [1, Math.log(1 + nv) - Math.log(1 + nu), gv[1] / nv, given ? du[1] / given : 0, sign.get(`${v},${u}`) ? 1 : 0],
        // Follow-up only: the gap split into the two people's own power.
        split: [1, Math.log(1 + nv), Math.log(1 + nu), gv[1] / nv, given ? du[1] / given : 0, sign.get(`${v},${u}`) ? 1 : 0],
        g: [1, Math.log(1 + gv[0]), Math.log(1 + gv[1])],
      });
    }
    gv[neg]++; du[neg]++; sign.set(`${u},${v}`, neg);
  }
  return { edges: edges.length, rows };
}

function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) if (r !== i) {
      const f = M[r][i] / M[i][i];
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

export function logit(rows, key, weights) { // Newton's method
  const k = rows[0][key].length;
  let b = Array(k).fill(0);
  for (let it = 0; it < 30; it++) {
    const g = Array(k).fill(0), H = Array.from({ length: k }, () => Array(k).fill(0));
    for (const r of rows) {
      const w = weights ? weights.get(r.v) ?? 0 : 1;
      if (!w) continue;
      const x = r[key];
      let z = 0;
      for (let i = 0; i < k; i++) z += b[i] * x[i];
      const p = 1 / (1 + Math.exp(-z)), q = w * p * (1 - p);
      for (let i = 0; i < k; i++) {
        g[i] += w * (r.y - p) * x[i];
        for (let j = 0; j <= i; j++) H[i][j] += q * x[i] * x[j];
      }
    }
    for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) H[j][i] = H[i][j];
    const step = solve(H, g);
    b = b.map((v, i) => v + step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-8) break;
  }
  return b;
}

export const interval = (xs) => { xs.sort((a, b) => a - b); return [xs[Math.floor(xs.length * 0.025)], xs[Math.floor(xs.length * 0.975)]]; };
export const r3 = (x) => Math.round(x * 1000) / 1000;

// One bootstrap draw: how many times each rated person is included.
export function resample(people) {
  const w = new Map();
  for (let j = 0; j < people.length; j++) {
    const p = people[Math.floor(random() * people.length)];
    w.set(p, (w.get(p) ?? 0) + 1);
  }
  return w;
}
