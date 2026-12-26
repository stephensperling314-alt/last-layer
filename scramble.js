// Scrambles. Runs inside the web worker (and in the tests).
import { FACES, SOLVED, applyMoves, compose, inverseState, invert, outerTurns, parseAlg, algStr } from './cube.js';
import { solve, fromCubies } from './solver.js';

// Even random numbers from the phone's cryptographic generator.
export function randInt(n) {
  const buf = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n;
  do crypto.getRandomValues(buf); while (buf[0] >= top);
  return buf[0] % n;
}
export const pick = (list) => list[randInt(list.length)];
function shuffled(n) {
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = randInt(i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}
const odd = (p) => { let k = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) k ^= 1; return k; };
const twists = (n, m) => { const t = Array.from({ length: n - 1 }, () => randInt(m)); t.push((m - (t.reduce((a, b) => a + b, 0) % m)) % m); return t; };

// One of the 43 quintillion positions, all equally likely.
export function randomState() {
  const cp = shuffled(8); let ep;
  do ep = shuffled(12); while (odd(ep) !== odd(cp));
  return fromCubies({ cp, co: twists(8, 3), ep, eo: twists(12, 2) });
}
const EASY = new Set([SOLVED.join(), ...FACES.flatMap((f) => [1, 2, 3].map((a) => applyMoves(SOLVED, [[f, a]]).join()))]);

// WCA rule 4b3: a random state out of all states that need at least 2 moves.
export function officialScramble() {
  let s;
  do s = randomState(); while (EASY.has(s.join()));
  return algStr(invert(solve(s, { maxLen: 21 })));
}

// Longest stretch of moves two sequences share, whichever way the top is turned.
const SPIN = [{}, { F: 'L', L: 'B', B: 'R', R: 'F' }, { F: 'B', B: 'F', L: 'R', R: 'L' }, { F: 'R', R: 'B', B: 'L', L: 'F' }];
export function sharedRun(a, b) {
  let best = 0;
  for (const spin of SPIN) {
    const x = a.map(([f, k]) => (spin[f] || f) + k), y = b.map(([f, k]) => f + k);
    for (let i = 0; i < x.length; i++) for (let j = 0; j < y.length; j++) {
      let n = 0; while (i + n < x.length && j + n < y.length && x[i + n] === y[j + n]) n++;
      if (n > best) best = n;
    }
  }
  return best;
}
const AXIS = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

const recent = []; // never hand out one of the last 1000 again

// A scramble from solved to `state` that does not give the algorithm away.
// Start with random moves, then let the solver find its own way from there.
export function caseScramble(state, algs, { maxLen = 17, tries = 3 } = {}) {
  const known = algs.map((a) => outerTurns(parseAlg(a)));
  let best = null;
  for (let round = 0; round < 12; round++) {
    const lead = [];
    while (lead.length < 2) {
      const f = pick(['R', 'L', 'F', 'B', 'U', 'D']);
      if (!lead.length || AXIS[lead[0][0]] !== AXIS[f]) lead.push([f, 1 + randInt(3)]);
    }
    const from = compose(inverseState(applyMoves(SOLVED, lead)), state);
    const rest = invert(solve(from, { maxLen: maxLen - 2 + (round > 5 ? 2 : 0), slice: 40 }));
    if (rest.length && AXIS[rest[0][0]] === AXIS[lead[1][0]]) continue;
    const moves = [...lead, ...rest];
    if (moves.length < 12) continue;
    const back = invert(moves);
    const leak = Math.max(...known.map((k) => Math.max(sharedRun(back, k), sharedRun(moves, k))));
    if (leak > 4 || recent.includes(algStr(moves))) continue;
    if (!best || moves.length < best.length) best = moves;
    if (--tries <= 0) break;
  }
  if (!best) return caseScramble(state, algs, { maxLen: maxLen + 2, tries: 1 });
  const text = algStr(best);
  recent.push(text); if (recent.length > 1000) recent.shift();
  return text;
}
