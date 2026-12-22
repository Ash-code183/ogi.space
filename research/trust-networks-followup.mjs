// Exploratory: written AFTER seeing the planned result, to try to break it.
// If the power gap only reflects what experienced raters do, the target's own
// power should stop mattering once the rater's power is held fixed.
import { NETWORKS, REPS, build, logit, resample, interval, r3 } from './lib.mjs';
for (const [name, file] of NETWORKS) {
  const { rows } = build(file);
  const b = logit(rows, 'split');
  const people = [...new Set(rows.map((r) => r.v))];
  const target = [], rater = [];
  for (let i = 0; i < REPS / 2; i++) { const s = logit(rows, 'split', resample(people)); target.push(s[1]); rater.push(s[2]); }
  console.log(JSON.stringify({ name, targetPower: r3(b[1]), targetCi: interval(target).map(r3), raterPower: r3(b[2]), raterCi: interval(rater).map(r3) }));
}
