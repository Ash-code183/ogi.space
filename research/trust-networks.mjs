// Two proxy tests of the working paper on public signed trust networks.
// Data: Bitcoin OTC and Bitcoin Alpha (Kumar et al. 2016), from SNAP.
//   curl -O https://snap.stanford.edu/data/soc-sign-bitcoinotc.csv.gz
//   curl -O https://snap.stanford.edu/data/soc-sign-bitcoinalpha.csv.gz
//   node research/trust-networks.mjs <folder with both files>
//
// ANALYSIS PLAN, written before the first run and not changed after it.
// Unit: one rating u -> v at time t. Only information from before t is used.
// Kept: ratings where u and v had each already received at least one rating.
// Outcome: the rating is negative.
//
// Test 1, claim H1 (people break trust less with the more powerful).
//   power(x) = ln(1 + ratings x has received). gap = power(v) - power(u).
//   Logistic model: gap + v's past share of negative ratings
//     + u's past share of negative ratings given + v has already rated u negatively.
//   H1 predicts a negative coefficient on gap.
//
// Test 2, the negativity multiplier gamma (paper 4.1).
//   Logistic model: ln(1 + positives v has received) + ln(1 + negatives v has received).
//   gamma = |negative coefficient| / |positive coefficient|. The paper needs gamma > 1.
//
// 95% intervals: 400 bootstrap resamples, clustered on the person rated.
import { NETWORKS, REPS, build, logit, resample, interval, r3 } from './lib.mjs';

const gammaOf = (b) => Math.abs(b[2]) / Math.abs(b[1]);

for (const [name, file] of NETWORKS) {
  const { edges, rows } = build(file);
  const h1 = logit(rows, 'h1'), g = logit(rows, 'g');
  const people = [...new Set(rows.map((r) => r.v))];
  const gaps = [], gammas = [], posB = [], negB = [];
  for (let i = 0; i < REPS; i++) {
    const w = resample(people);
    gaps.push(logit(rows, 'h1', w)[1]);
    const b = logit(rows, 'g', w);
    gammas.push(gammaOf(b)); posB.push(b[1]); negB.push(b[2]);
  }
  const sorted = [...rows].sort((a, b) => a.gap - b.gap);
  const quintiles = [0, 1, 2, 3, 4].map((q) => {
    const part = sorted.slice(Math.floor((q * rows.length) / 5), Math.floor(((q + 1) * rows.length) / 5));
    return r3(part.reduce((s, r) => s + r.y, 0) / part.length);
  });
  console.log(JSON.stringify({
    name, ratings: edges, used: rows.length, people: people.length, negativeShare: r3(rows.reduce((s, r) => s + r.y, 0) / rows.length),
    test1: { gap: r3(h1[1]), ci: interval(gaps).map(r3), oddsRatio: r3(Math.exp(h1[1])), others: h1.slice(2).map(r3), negativeRateByGapQuintile: quintiles },
    test2: { positive: r3(g[1]), positiveCi: interval(posB).map(r3), negative: r3(g[2]), negativeCi: interval(negB).map(r3), gamma: r3(gammaOf(g)), ci: interval(gammas).map(r3) },
  }, null, 1));
}
