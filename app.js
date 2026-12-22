import { HELIX, HELIX_PROMPTS, LEVERS, pStar, closeness, applyPrompts, bestMoves, applyMoves, encodeTeam, decodeTeam } from './engine.js';
import { connectAccess } from './access-form.js';

const $ = (id) => document.getElementById(id);
const pct = (x) => `${Math.round(x * 100)}%`;
const SVG = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent?.append(node);
  return node;
};

// ---------- Orbit: distance from the centre is each person's remaining gap ----------
const NEAR = 82, FAR = 262;

function drawOrbit(svg, people, feud) {
  svg.replaceChildren();
  for (const t of [0, 0.5, 1]) el('circle', { class: 'ring', r: NEAR + t * (FAR - NEAR) }, svg);
  el('path', { class: 'axis', d: 'M0-40V40M-40 0H40' }, svg);
  el('path', { class: 'goal-mark', d: 'M0-20 20 0 0 20-20 0Z' }, svg);
  const lines = el('g', {}, svg);
  const nodes = people.map(() => {
    const g = el('g', { class: 'person' }, svg);
    el('circle', { r: 11 }, g);
    return { g, text: el('text', { y: 38 }, g), spoke: el('line', { class: 'spoke' }, lines), x: 0, y: 0 };
  });
  const feudLine = feud && el('line', { class: 'feud' }, lines);

  const place = (now) => now.forEach((p, i) => {
    const near = closeness(p);
    const r = NEAR + (1 - near) * (FAR - NEAR);
    const a = (i / now.length) * Math.PI * 2 - Math.PI / 2;
    const n = nodes[i];
    n.x = Math.cos(a) * r; n.y = Math.sin(a) * r;
    n.g.style.transform = `translate(${n.x}px, ${n.y}px)`;
    n.g.setAttribute('class', `person ${near < 0.51 ? 'far' : near > 0.75 ? 'near' : ''}`);
    n.text.textContent = p.name.length > 13 ? `${p.name.slice(0, 12)}…` : p.name;
  });
  // Lines follow the circles while CSS moves them, then stop.
  let until = 0, running = false;
  const follow = () => {
    const at = nodes.map((n) => {
      const m = new DOMMatrix(getComputedStyle(n.g).transform);
      return [m.e, m.f];
    });
    nodes.forEach((n, i) => { n.spoke.setAttribute('x2', at[i][0]); n.spoke.setAttribute('y2', at[i][1]); });
    if (feudLine) {
      const [a, b] = feud.map((i) => at[i]);
      feudLine.setAttribute('x1', a[0]); feudLine.setAttribute('y1', a[1]);
      feudLine.setAttribute('x2', b[0]); feudLine.setAttribute('y2', b[1]);
    }
    running = performance.now() < until;
    if (running) requestAnimationFrame(follow);
  };
  const update = (now) => {
    place(now);
    until = performance.now() + 900;
    if (!running) { running = true; requestAnimationFrame(follow); }
  };
  update(people);
  return update;
}

// ---------- Project Helix ----------
const active = new Set();
const moveHelix = drawOrbit($('helix'), HELIX, [1, 2]);
const helixButtons = document.querySelectorAll('[data-prompt]');
for (const b of helixButtons) {
  b.addEventListener('click', () => {
    const id = b.dataset.prompt;
    active.has(id) ? active.delete(id) : active.add(id);
    b.setAttribute('aria-pressed', active.has(id));
    const now = applyPrompts(HELIX, HELIX_PROMPTS, active);
    moveHelix(now);
    $('helix-score').textContent = pct(pStar(now));
    $('helix-status').textContent = active.size === 3
      ? 'after three conversations. The other four were left alone.'
      : 'of the way to a team that ships';
  });
}

// ---------- Your team ----------
const LABEL = { n: 'Needs', w: 'Wants', s: 'Skills' };
const ASK = {
  n: (who) => `Ask ${who} what they need covered before they can commit.`,
  w: (who) => `Ask ${who} what they'd want out of this for themselves.`,
  s: (who) => `Find out what ${who} would have to learn, or who could work beside them.`,
};
const ASK_SELF = {
  n: 'Work out what you need covered before you can commit.',
  w: "Work out what you'd want out of this for yourself.",
  s: "Work out what you'd have to learn, or who could work beside you.",
};
const REASON = { n: 'Needs are the widest gap.', w: 'Wants are the widest gap.', s: 'Skills are the widest gap.' };
const starter = () => [
  { name: 'You', n: 0.7, w: 0.8, s: 0.6 },
  { name: 'Co-founder', n: 0.6, w: 0.5, s: 0.8 },
  { name: 'First engineer', n: 0.7, w: 0.3, s: 0.8 },
  { name: 'Key customer', n: 0.4, w: 0.6, s: 0.7 },
];
let team = starter();
let moveMine;

function loadFromLink() {
  const saved = decodeTeam(location.hash);
  if (!saved) return false;
  team = saved.people;
  $('goal').value = saved.goal;
  return true;
}

function renderPeople() {
  $('people').replaceChildren(...team.map((p, i) => {
    const li = document.createElement('li');
    const who = document.createElement('label');
    who.className = 'who';
    who.textContent = 'Name';
    const name = Object.assign(document.createElement('input'), { type: 'text', maxLength: 24, value: p.name });
    name.addEventListener('input', () => { p.name = name.value; read(); });
    who.append(name);
    li.append(who);
    for (const k of LEVERS) {
      const label = document.createElement('label');
      const caption = document.createElement('span');
      const value = document.createElement('b');
      value.textContent = pct(p[k]);
      caption.append(`${LABEL[k]} `, value);
      const range = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, step: 5, value: Math.round(p[k] * 100) });
      range.addEventListener('input', () => { p[k] = range.value / 100; value.textContent = pct(p[k]); read(); });
      label.append(caption, range);
      li.append(label);
    }
    const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'remove', textContent: '×', disabled: team.length === 1 });
    remove.setAttribute('aria-label', `Remove ${p.name || 'this person'}`);
    remove.addEventListener('click', () => { team.splice(i, 1); rebuild(); $('add').focus(); });
    li.append(remove);
    return li;
  }));
  $('add').disabled = team.length >= 8;
}

function read() {
  $('share-status').textContent = '';
  const shown = team.map((p, i) => ({ ...p, name: p.name.trim() || `Person ${i + 1}` }));
  moveMine(shown);
  const now = pStar(shown);
  const moves = bestMoves(shown);
  $('mine-score').textContent = pct(now);
  $('mine-status').textContent = moves.length
    ? `aligned today. About ${pct(pStar(applyMoves(shown, moves)))} if ${moves.length === 1 ? 'this conversation lands' : `these ${moves.length} conversations land`}.`
    : 'aligned. Nobody needs convincing, so go.';
  $('moves').replaceChildren(...moves.map((m, i) => {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    const who = shown[m.index].name;
    const self = /^(you|me|myself)$/i.test(who);
    title.textContent = `${i === 0 ? 'Start with' : 'Then'} ${self ? 'yourself' : who}`;
    const why = document.createElement('span');
    why.textContent = `${REASON[m.lever]} ${self ? ASK_SELF[m.lever] : ASK[m.lever](who)}`;
    li.append(title, why);
    return li;
  }));
}

function rebuild() {
  renderPeople();
  moveMine = drawOrbit($('mine'), team);
  read();
}

$('team-form').addEventListener('submit', (e) => e.preventDefault());
$('goal').addEventListener('input', () => { $('share-status').textContent = ''; });
$('add').addEventListener('click', () => {
  team.push({ name: '', n: 0.5, w: 0.5, s: 0.5 });
  rebuild();
  $('people').lastElementChild.querySelector('input').focus();
});
$('share').addEventListener('click', async () => {
  const link = `${location.origin}/#${encodeTeam($('goal').value.trim(), team)}`;
  try {
    await navigator.clipboard.writeText(link);
    $('share-status').textContent = 'Link copied';
  } catch {
    history.replaceState(null, '', link);
    $('share-status').textContent = 'The link is in your address bar';
  }
});
const openLink = () => { if (loadFromLink()) { rebuild(); $('team').scrollIntoView(); } };
addEventListener('hashchange', openLink);
rebuild();
openLink();

// ---------- Early access ----------
connectAccess($('access-form'), $('access-status'), 'access');
