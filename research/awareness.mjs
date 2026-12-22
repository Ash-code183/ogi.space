// Section 7.3: awareness scores from the paper's own vectors and weights.
const w = [1, 2, 3, 4, 5, 6, 7].map((j) => Math.log(j + 1) / Math.log(8));
const Z = w.reduce((a, b) => a + b, 0);
const V = { CEO: [.7, .5, .6, .8, .7, .6, .7], CTO: [.5, .3, .4, -.2, .5, .4, .5], 'VP Eng': [.4, .2, .1, -.3, 0, -.4, .1], Designer: [.6, .5, .7, .6, .8, .5, .4], GTM: [.4, .2, -.3, -.5, -.3, -.4, -.4] };
console.log('weights', w.map((x) => x.toFixed(2)).join(' '), 'Z', Z.toFixed(2));
for (const [k, v] of Object.entries(V)) console.log(k, (v.reduce((s, x, i) => s + w[i] * Math.max(0, x), 0) / Z).toFixed(2));
