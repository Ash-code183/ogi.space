import test from 'node:test';
import assert from 'node:assert/strict';
import { HELIX, HELIX_PROMPTS, pStar, applyPrompts, bestMoves, applyMoves, closeness, encodeTeam, decodeTeam } from '../engine.js';

test('Helix starts at 0.47, as in paper 5.1', () => assert.equal(pStar(HELIX).toFixed(2), '0.47'));
test('all three prompts give 0.70', () => {
  assert.equal(pStar(applyPrompts(HELIX, HELIX_PROMPTS, new Set(['cto', 'vpe', 'gtm']))).toFixed(2), '0.70');
});
test('no prompts changes nothing', () => assert.equal(pStar(applyPrompts(HELIX, HELIX_PROMPTS, new Set())), pStar(HELIX)));
test('surplus is capped and empty is zero', () => {
  assert.equal(pStar([{ n: 1, w: 1, s: 1 }]), 1);
  assert.equal(closeness({ n: 1, w: 1, s: 1 }), 1);
  assert.equal(pStar([]), 0);
});
test('best move is the largest gain and matches a brute recompute', () => {
  const [m] = bestMoves(HELIX);
  assert.equal(HELIX[m.index].id, 'cto');
  assert.equal(m.lever, 'w');
  assert.ok(Math.abs(pStar(applyMoves(HELIX, [m])) - pStar(HELIX) - m.gain) < 1e-9);
});
test('a finished team has no moves', () => assert.deepEqual(bestMoves([{ n: 0.8, w: 0.8, s: 0.8 }]), []));
test('team survives a round trip, junk does not', () => {
  const people = [{ name: 'Zoë & co. = 1', n: 0.35, w: 0.8, s: 0 }];
  assert.deepEqual(decodeTeam('#' + encodeTeam('Ship it, 100%', people)), { goal: 'Ship it, 100%', people });
  assert.equal(decodeTeam('#access'), null);
  assert.equal(decodeTeam('#p=x.y'), null);
  assert.equal(decodeTeam('#p=999.10.10.A').people[0].n, 1);
});
