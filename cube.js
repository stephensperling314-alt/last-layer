// Cube simulator. Works on 54 stickers, so wide moves, slices and whole-cube
// rotations are all just sticker permutations and need no special handling.
// Sticker order: U1-9 R1-9 F1-9 D1-9 L1-9 B1-9.

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const CENTERS = [4, 13, 22, 31, 40, 49];

const geo = []; // {p:[x,y,z], n:[x,y,z]}; x right, y up, z toward you
{
  const place = {
    U: (r, c) => [[c - 1, 1, r - 1], [0, 1, 0]],
    R: (r, c) => [[1, 1 - r, 1 - c], [1, 0, 0]],
    F: (r, c) => [[c - 1, 1 - r, 1], [0, 0, 1]],
    D: (r, c) => [[c - 1, -1, 1 - r], [0, -1, 0]],
    L: (r, c) => [[-1, 1 - r, c - 1], [-1, 0, 0]],
    B: (r, c) => [[1 - c, 1 - r, -1], [0, 0, -1]],
  };
  for (const f of FACES) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const [p, n] = place[f](r, c);
    geo.push({ p, n });
  }
}
const keyOf = (p, n) => p.join() + '|' + n.join();
const geoIndex = new Map(geo.map((g, i) => [keyOf(g.p, g.n), i]));

const turnX = ([x, y, z]) => [x, z, 0 - y]; // same way as R
const turnY = ([x, y, z]) => [0 - z, y, x]; // same way as U
const turnZ = ([x, y, z]) => [y, 0 - x, z]; // same way as F
const fix = (v) => v.map((k) => k + 0 || 0);

// name: [axis, which layers, direction]
const BASE = {
  R: [0, (k) => k === 1, 1], L: [0, (k) => k === -1, -1], M: [0, (k) => k === 0, -1],
  r: [0, (k) => k >= 0, 1], l: [0, (k) => k <= 0, -1], x: [0, () => true, 1],
  U: [1, (k) => k === 1, 1], D: [1, (k) => k === -1, -1], E: [1, (k) => k === 0, -1],
  u: [1, (k) => k >= 0, 1], d: [1, (k) => k <= 0, -1], y: [1, () => true, 1],
  F: [2, (k) => k === 1, 1], B: [2, (k) => k === -1, -1], S: [2, (k) => k === 0, 1],
  f: [2, (k) => k >= 0, 1], b: [2, (k) => k <= 0, -1], z: [2, () => true, 1],
};
const TURN = [turnX, turnY, turnZ];

// MOVES[name][amount] : new[j] = old[ perm[j] ]
export const MOVES = {};
for (const [name, [axis, inLayer, dir]] of Object.entries(BASE)) {
  const quarter = new Uint8Array(54);
  const reps = dir === 1 ? 1 : 3;
  for (let i = 0; i < 54; i++) {
    let { p, n } = geo[i];
    if (inLayer(p[axis])) for (let k = 0; k < reps; k++) { p = fix(TURN[axis](p)); n = fix(TURN[axis](n)); }
    quarter[geoIndex.get(keyOf(p, n))] = i;
  }
  const half = quarter.map((_, j) => quarter[quarter[j]]);
  const back = quarter.map((_, j) => half[quarter[j]]);
  MOVES[name] = [null, quarter, half, back];
}

export const SOLVED = Uint8Array.from({ length: 54 }, (_, i) => i);

// ---------- notation ----------
export class AlgError extends Error {}

// Accepts typed input: curly quotes, R3, R2', Rw, brackets.
export function parseAlg(text) {
  const s = String(text).replace(/[\u2018\u2019\u02BC\u2032\u00B4`]/g, "'").replace(/[\[\](){},.*\u00B7]/g, ' ');
  const out = [];
  const re = /\s*(?:([URFDLB])w|([URFDLBurfdlbMESxyz]))(\d?)('?)/y;
  let i = 0;
  while (i < s.length) {
    if (/^\s*$/.test(s.slice(i))) break;
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) throw new AlgError(`I can't read "${s.slice(i).trim().split(/\s+/)[0]}"`);
    const name = m[1] ? m[1].toLowerCase() : m[2];
    let amount = m[3] === '' ? 1 : +m[3];
    if (m[4]) amount = -amount;
    amount = ((amount % 4) + 4) % 4;
    if (amount) out.push([name, amount]);
    i = re.lastIndex;
  }
  return out;
}
export const moveStr = ([n, a]) => n + (a === 1 ? '' : a === 2 ? '2' : "'");
export const algStr = (moves) => moves.map(moveStr).join(' ');
export const invert = (moves) => moves.slice().reverse().map(([n, a]) => [n, 4 - a]);

// ---------- states ----------
// A state is a list: state[position] = which sticker is there now.
export function applyMoves(state, moves) {
  let cur = state;
  for (const [n, a] of moves) {
    const p = MOVES[n][a];
    const next = new Uint8Array(54);
    for (let j = 0; j < 54; j++) next[j] = cur[p[j]];
    cur = next;
  }
  return cur;
}
export const fromAlg = (alg) => applyMoves(SOLVED, typeof alg === 'string' ? parseAlg(alg) : alg);
// "do a, then do b", where a and b are given as states reached from solved
export function compose(a, b) {
  const out = new Uint8Array(54);
  for (let j = 0; j < 54; j++) out[j] = a[b[j]];
  return out;
}
export function inverseState(a) {
  const out = new Uint8Array(54);
  for (let j = 0; j < 54; j++) out[a[j]] = j;
  return out;
}
const ROTATIONS = (() => {
  const list = [];
  const seen = new Set();
  const grow = [SOLVED];
  while (grow.length) {
    const s = grow.pop();
    const k = s.join();
    if (seen.has(k)) continue;
    seen.add(k); list.push(s);
    grow.push(compose(s, MOVES.x[1]), compose(s, MOVES.y[1]));
  }
  return list; // 24
})();
// Turn the whole cube back to the home hold (each center on its own face).
export function toHome(state) {
  for (const r of ROTATIONS) {
    let ok = true;
    const t = compose(state, r);
    for (const c of CENTERS) if (t[c] !== c) { ok = false; break; }
    if (ok) return t;
  }
  throw new Error('unreachable');
}
export const isSolved = (state) => {
  const t = toHome(state);
  for (let i = 0; i < 54; i++) if (t[i] !== i) return false;
  return true;
};
// Face letter index (0-5) shown at every position.
export const colors = (state) => Array.from(state, (s) => (s / 9) | 0);

// The position a given algorithm solves, held in the home position.
export function caseState(alg) {
  const moves = typeof alg === 'string' ? parseAlg(alg) : alg;
  // Undo the algorithm from a cube that sits wherever the algorithm leaves it.
  const end = applyMoves(SOLVED, moves);
  const inv = inverseState(end);
  // inv may leave the centers rotated; re-color so that the start hold is home.
  for (const r of ROTATIONS) {
    const t = compose(r, inv);
    if (CENTERS.every((c) => t[c] === c)) return t;
  }
  throw new Error('unreachable');
}

// ---------- last-layer checks ----------
const U_LAYER = new Set();
for (let i = 0; i < 54; i++) if (geo[i].p[1] === 1) U_LAYER.add(i);
export const f2lSolved = (homeState) => {
  for (let i = 0; i < 54; i++) if (!U_LAYER.has(i) && homeState[i] !== i) return false;
  return true;
};
// Side stickers seen from above. left/right run back to front, back/front run left to right.
export const SIDES = {
  back: [47, 46, 45], front: [18, 19, 20], left: [36, 37, 38], right: [11, 10, 9],
};
const LL = [0, 1, 2, 3, 5, 6, 7, 8, ...SIDES.back, ...SIDES.right, ...SIDES.front, ...SIDES.left];
const Upow = [SOLVED, MOVES.U[1], MOVES.U[2], MOVES.U[3]];

export const oriented = (s) => [0, 1, 2, 3, 5, 6, 7, 8].every((i) => s[i] < 9);
export function ollKey(homeState) {
  let best = null;
  for (let a = 0; a < 4; a++) {
    const t = compose(homeState, Upow[a]);
    const k = LL.map((i) => (t[i] < 9 ? '1' : '0')).join('');
    if (best === null || k < best) best = k;
  }
  return best;
}
export function pllKey(homeState) {
  let best = null;
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const t = compose(compose(Upow[b], homeState), Upow[a]);
    const k = LL.map((i) => String.fromCharCode(40 + t[i])).join('');
    if (best === null || k < best) best = k;
  }
  return best;
}
export { Upow, LL, geo };

// Every last-layer arrangement with the top already one color: 288 of them.
export const LL_CORNERS = [[0, 36, 47], [2, 45, 11], [8, 9, 20], [6, 18, 38]]; // each clockwise from the top sticker
export const LL_EDGES = [[1, 46], [5, 10], [7, 19], [3, 37]];
const PERMS4 = (() => {
  const out = [];
  const go = (pre, rest) => { if (!rest.length) out.push(pre); rest.forEach((v, i) => go([...pre, v], rest.filter((_, k) => k !== i))); };
  go([], [0, 1, 2, 3]);
  return out;
})();
const parity = (p) => { let k = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) k ^= 1; return k; };
export const LL_PERMS = (() => {
  const out = [];
  for (const c of PERMS4) for (const e of PERMS4) if (parity(c) === parity(e)) out.push(buildLL(c, [0, 0, 0, 0], e, [0, 0, 0, 0]));
  return out;
})();
export function buildLL(cp, co, ep, eo) {
  const s = SOLVED.slice();
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 3; k++) s[LL_CORNERS[i][(k + co[i]) % 3]] = LL_CORNERS[cp[i]][k];
    for (let k = 0; k < 2; k++) s[LL_EDGES[i][(k + eo[i]) % 2]] = LL_EDGES[ep[i]][k];
  }
  return s;
}

// ---------- outer-turn form (used to compare algorithms with scrambles) ----------
const AS_OUTER = { // slice or wide move = outer turns + rotation
  r: [['L', 1], ['x', 1]], l: [['R', 1], ['x', 3]], u: [['D', 1], ['y', 1]], d: [['U', 1], ['y', 3]],
  f: [['B', 1], ['z', 1]], b: [['F', 1], ['z', 3]],
  M: [['L', 3], ['R', 1], ['x', 3]], E: [['D', 3], ['U', 1], ['y', 3]], S: [['F', 3], ['B', 1], ['z', 1]],
};
export function outerTurns(moves) {
  let frame = SOLVED; // which home face sits at each face right now
  const out = [];
  const push = (f, a) => {
    const last = out[out.length - 1];
    if (last && last[0] === f) { last[1] = (last[1] + a) % 4; if (!last[1]) out.pop(); } else out.push([f, a]);
  };
  const step = (n, a) => {
    if (n === 'x' || n === 'y' || n === 'z') { frame = compose(frame, MOVES[n][a]); return; }
    push(FACES[(frame[CENTERS[FACES.indexOf(n)]] / 9) | 0], a);
  };
  for (const [n, a] of moves) {
    if (AS_OUTER[n]) for (const [m, k] of AS_OUTER[n]) step(m, (k * a) % 4);
    else step(n, a);
  }
  return out;
}
