// The model from the working paper, sections 5 and 8. Pure functions, no DOM.
// Every value is 0..1: how much of a person's needs, wants or skills is in place.

export const LEVERS = ['n', 'w', 's'];
export const DEFAULT_TARGET = { n: 0.8, w: 0.8, s: 0.8 };

// Paper 5.1: seven people and the state each one must reach for Helix to ship.
export const HELIX = [
  { id: 'ceo', name: 'CEO', n: 0.9, w: 0.6, s: 0.7, target: { n: 0.9, w: 0.8, s: 0.8 } },
  { id: 'cto', name: 'CTO', n: 0.9, w: 0.4, s: 0.9, target: { n: 0.9, w: 0.8, s: 0.9 } },
  { id: 'vpe', name: 'VP Eng', n: 0.6, w: 0.2, s: 0.7, target: { n: 0.8, w: 0.8, s: 0.8 } },
  { id: 'hop', name: 'Product', n: 0.8, w: 0.5, s: 0.8, target: { n: 0.8, w: 0.8, s: 0.9 } },
  { id: 'des', name: 'Design', n: 0.7, w: 0.5, s: 0.6, target: { n: 0.8, w: 0.7, s: 0.7 } },
  { id: 'gtm', name: 'Sales', n: 0.8, w: 0.3, s: 0.5, target: { n: 0.8, w: 0.7, s: 0.6 } },
  { id: 'inv', name: 'Investor', n: 0.9, w: 0.4, s: 0.6, target: { n: 0.9, w: 0.7, s: 0.7 } },
];

// Paper 8.3: what each of the three prompts changes.
export const HELIX_PROMPTS = {
  cto: { w: 0.8 },
  vpe: { w: 0.7, n: 0.8 },
  gtm: { w: 0.7 },
};

const targetOf = (p) => p.target || DEFAULT_TARGET;
const product = (v) => v.n * v.w * v.s;

// A surplus in one person cannot stand in for someone else's gap, so cap at target.
export const contribution = (p) => Math.min(product(p), product(targetOf(p)));
export const closeness = (p) => contribution(p) / product(targetOf(p));

// Equation 8, element-wise reading.
export function pStar(people) {
  const goal = people.reduce((sum, p) => sum + product(targetOf(p)), 0);
  return goal ? people.reduce((sum, p) => sum + contribution(p), 0) / goal : 0;
}

export function applyPrompts(people, prompts, active) {
  return people.map((p) => (active.has(p.id) ? { ...p, ...prompts[p.id] } : p));
}

// For each person, the single lever that moves the whole group most when
// raised to target. Sorted by gain; people with nothing to gain are left out.
export function bestMoves(people, limit = 3) {
  const before = pStar(people);
  return people
    .map((p, index) => {
      const options = LEVERS.filter((k) => p[k] < targetOf(p)[k]).map((lever) => {
        const next = people.map((q, i) => (i === index ? { ...q, [lever]: targetOf(q)[lever] } : q));
        return { index, lever, from: p[lever], to: targetOf(p)[lever], gain: pStar(next) - before };
      });
      return options.sort((a, b) => b.gain - a.gain)[0];
    })
    .filter((m) => m && m.gain > 0.0005)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, limit);
}

export function applyMoves(people, moves) {
  const next = people.map((p) => ({ ...p }));
  for (const m of moves) next[m.index][m.lever] = m.to;
  return next;
}

// Teams travel in the URL fragment, which browsers never send to a server.
export const encodeTeam = (goal, people) =>
  new URLSearchParams([
    ['goal', goal],
    ...people.map((p) => ['p', [...LEVERS.map((k) => Math.round(p[k] * 100)), p.name].join('.')]),
  ]).toString();

export function decodeTeam(fragment) {
  const q = new URLSearchParams(fragment.replace(/^#/, ''));
  const people = q.getAll('p').slice(0, 8).flatMap((row) => {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(.*)$/s.exec(row);
    if (!m) return [];
    const [n, w, s] = m.slice(1, 4).map((v) => Math.min(100, Number(v)) / 100);
    return [{ name: m[4].slice(0, 24), n, w, s }];
  });
  return people.length ? { goal: (q.get('goal') || '').slice(0, 80), people } : null;
}
