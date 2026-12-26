// Two-phase solver (Kociemba's method), written for this app.
// Phase 1 brings the cube into <U,D,R2,L2,F2,B2>; phase 2 finishes it.
import { FACES, SOLVED, CENTERS, applyMoves, compose, inverseState, invert } from './cube.js';

const CF = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]]; // URF UFL ULB UBR DFR DLF DBL DRB
const EF = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]]; // UR UF UL UB DR DF DL DB FR FL BL BR

export function toCubies(state) {
  const cp = [], co = [], ep = [], eo = [];
  for (let i = 0; i < 8; i++) {
    const here = CF[i].map((k) => state[k]);
    const j = CF.findIndex((c) => c.includes(here[0]));
    cp[i] = j; co[i] = here.indexOf(CF[j][0]);
  }
  for (let i = 0; i < 12; i++) {
    const here = EF[i].map((k) => state[k]);
    const j = EF.findIndex((c) => c.includes(here[0]));
    ep[i] = j; eo[i] = here.indexOf(EF[j][0]);
  }
  return { cp, co, ep, eo };
}
export function fromCubies({ cp, co, ep, eo }) {
  const s = new Uint8Array(54);
  for (const c of [4, 13, 22, 31, 40, 49]) s[c] = c;
  for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) s[CF[i][(k + co[i]) % 3]] = CF[cp[i]][k];
  for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) s[EF[i][(k + eo[i]) % 2]] = EF[ep[i]][k];
  return s;
}
export { CF, EF };

// Quarter turns in cubie form (piece now at i came from position cp[i]).
const M = {
  U: { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: Array(12).fill(0) },
  R: { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: Array(12).fill(0) },
  F: { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  D: { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: Array(12).fill(0) },
  L: { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: Array(12).fill(0) },
  B: { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
};
export { M as CUBIE_MOVES };
export function mulCubies(a, b) {
  return {
    cp: b.cp.map((v) => a.cp[v]), co: b.cp.map((v, i) => (a.co[v] + b.co[i]) % 3),
    ep: b.ep.map((v) => a.ep[v]), eo: b.ep.map((v, i) => (a.eo[v] + b.eo[i]) % 2),
  };
}
const MV = []; // 18 moves: face*3 + (turns-1)
for (const f of FACES) { let c = M[f]; for (let k = 0; k < 3; k++) { MV.push(c); c = mulCubies(c, M[f]); } }
const P2 = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16]; // U* D* R2 F2 L2 B2

const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495, N_P8 = 40320, N_P4 = 24;
const binom = Array.from({ length: 13 }, () => new Int32Array(6));
for (let n = 0; n < 13; n++) { binom[n][0] = 1; for (let k = 1; k < 6; k++) binom[n][k] = n ? binom[n - 1][k - 1] + binom[n - 1][k] : 0; }

const rankPerm = (p, n) => { let r = 0; for (let i = 0; i < n; i++) { let c = 0; for (let j = i + 1; j < n; j++) if (p[j] < p[i]) c++; r = r * (n - i) + c; } return r; };
const unrankPerm = (r, n) => {
  const d = new Array(n); for (let i = n - 1; i >= 0; i--) { d[i] = r % (n - i); r = (r / (n - i)) | 0; }
  const pool = Array.from({ length: n }, (_, i) => i); return d.map((k) => pool.splice(k, 1)[0]);
};
const getTwist = (co) => { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + co[i]; return r; };
const getFlip = (eo) => { let r = 0; for (let i = 0; i < 11; i++) r = r * 2 + eo[i]; return r; };
const getSlice = (ep) => { let r = 0, x = 0; for (let j = 11; j >= 0; j--) if (ep[j] >= 8) { r += binom[11 - j][x + 1]; x++; } return r; };

let T = null;
export function initSolver() {
  if (T) return;
  const twistMv = new Uint16Array(N_TWIST * 18), flipMv = new Uint16Array(N_FLIP * 18), sliceMv = new Uint16Array(N_SLICE * 18);
  for (let t = 0; t < N_TWIST; t++) {
    const co = []; let r = t, sum = 0; for (let i = 6; i >= 0; i--) { co[i] = r % 3; sum += co[i]; r = (r / 3) | 0; } co[7] = (3 - (sum % 3)) % 3;
    for (let m = 0; m < 18; m++) twistMv[t * 18 + m] = getTwist(MV[m].cp.map((v, i) => (co[v] + MV[m].co[i]) % 3));
  }
  for (let t = 0; t < N_FLIP; t++) {
    const eo = []; let r = t, sum = 0; for (let i = 10; i >= 0; i--) { eo[i] = r & 1; sum += eo[i]; r >>= 1; } eo[11] = sum & 1;
    for (let m = 0; m < 18; m++) flipMv[t * 18 + m] = getFlip(MV[m].ep.map((v, i) => (eo[v] + MV[m].eo[i]) & 1));
  }
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) for (let d = c + 1; d < 12; d++) {
    const ep = new Array(12).fill(0); ep[a] = ep[b] = ep[c] = ep[d] = 8;
    const s = getSlice(ep);
    for (let m = 0; m < 18; m++) sliceMv[s * 18 + m] = getSlice(MV[m].ep.map((v) => ep[v]));
  }
  const cpMv = new Uint16Array(N_P8 * 10), epMv = new Uint16Array(N_P8 * 10), spMv = new Uint8Array(N_P4 * 10);
  const tmp = new Array(8);
  for (let p = 0; p < N_P8; p++) {
    const perm = unrankPerm(p, 8);
    for (let k = 0; k < 10; k++) {
      const mv = MV[P2[k]];
      for (let i = 0; i < 8; i++) tmp[i] = perm[mv.cp[i]];
      cpMv[p * 10 + k] = rankPerm(tmp, 8);
      for (let i = 0; i < 8; i++) tmp[i] = perm[mv.ep[i]];
      epMv[p * 10 + k] = rankPerm(tmp, 8);
    }
  }
  for (let p = 0; p < N_P4; p++) {
    const perm = unrankPerm(p, 4);
    for (let k = 0; k < 10; k++) spMv[p * 10 + k] = rankPerm([8, 9, 10, 11].map((i) => perm[MV[P2[k]].ep[i] - 8]), 4);
  }
  const bfs = (nA, nB, start, moves, mvA, mvB) => {
    const dist = new Int8Array(nA * nB).fill(-1), queue = new Int32Array(nA * nB);
    let head = 0, tail = 0; dist[start] = 0; queue[tail++] = start;
    while (head < tail) {
      const v = queue[head++], a = (v / nB) | 0, b = v - a * nB, d = dist[v] + 1;
      for (let m = 0; m < moves; m++) {
        const w = mvA[a * moves + m] * nB + mvB[b * moves + m];
        if (dist[w] < 0) { dist[w] = d; queue[tail++] = w; }
      }
    }
    return dist;
  };
  const slice0 = getSlice([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  T = {
    twistMv, flipMv, sliceMv, cpMv, epMv, spMv, slice0,
    prTS: bfs(N_TWIST, N_SLICE, slice0, 18, twistMv, sliceMv), prFS: bfs(N_FLIP, N_SLICE, slice0, 18, flipMv, sliceMv),
    prCS: bfs(N_P8, N_P4, 0, 10, cpMv, spMv), prES: bfs(N_P8, N_P4, 0, 10, epMv, spMv),
  };
}

// Returns move indexes, or null if nothing of maxLen or less turned up in time.
function search(cube, maxLen, deadline) {
  const { twistMv, flipMv, sliceMv, cpMv, epMv, spMv, slice0, prTS, prFS, prCS, prES } = T;
  const path = new Int8Array(40);
  let found = null, ticks = 0, stop = false;

  const phase2 = (cp, ep, sp, left, depth, last) => {
    if (left === 0) return cp === 0 && ep === 0 && sp === 0;
    for (let k = 0; k < 10; k++) {
      const m = P2[k], f = (m / 3) | 0;
      if (f === last || (last >= 0 && f === last - 3)) continue;
      const c = cpMv[cp * 10 + k], s = spMv[sp * 10 + k];
      if (prCS[c * 24 + s] >= left) continue;
      const e = epMv[ep * 10 + k];
      if (prES[e * 24 + s] >= left) continue;
      path[depth] = m;
      if (phase2(c, e, s, left - 1, depth + 1, f)) return true;
    }
    return false;
  };
  const tryPhase2 = (len) => {
    if ((++ticks & 63) === 0 && Date.now() > deadline) { stop = true; return true; }
    let cp = cube.cp, ep = cube.ep;
    for (let i = 0; i < len; i++) { const m = MV[path[i]]; cp = m.cp.map((v) => cp[v]); ep = m.ep.map((v) => ep[v]); }
    const c = rankPerm(cp, 8), e = rankPerm(ep, 8), s = rankPerm([ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8], 4);
    const low = Math.max(prCS[c * 24 + s], prES[e * 24 + s]);
    const cap = Math.min(maxLen - len, 11);
    const last = len ? (path[len - 1] / 3) | 0 : -1;
    for (let d = low; d <= cap; d++) if (phase2(c, e, s, d, len, last)) { found = Array.from(path.slice(0, len + d)); return true; }
    return false;
  };
  const phase1 = (tw, fl, sl, left, depth, last) => {
    if (left === 0) {
      if (depth) { const m = path[depth - 1]; if (P2.includes(m)) return false; }
      return tryPhase2(depth);
    }
    for (let m = 0; m < 18; m++) {
      const f = (m / 3) | 0;
      if (f === last || (last >= 0 && f === last - 3)) { m += 2; continue; }
      const t = twistMv[tw * 18 + m], s = sliceMv[sl * 18 + m];
      if (prTS[t * N_SLICE + s] >= left) continue;
      const g = flipMv[fl * 18 + m];
      if (prFS[g * N_SLICE + s] >= left) continue;
      path[depth] = m;
      if (phase1(t, g, s, left - 1, depth + 1, f)) return true;
    }
    return false;
  };
  const tw = getTwist(cube.co), fl = getFlip(cube.eo), sl = getSlice(cube.ep);
  const start = Math.max(prTS[tw * N_SLICE + sl], prFS[fl * N_SLICE + sl]);
  for (let d = start; d <= Math.min(maxLen, 20) && !stop; d++) if (phase1(tw, fl, sl, d, 0, -1)) break;
  return found;
}
const toMoves = (list) => list.map((m) => [FACES[(m / 3) | 0], (m % 3) + 1]);

// The same cube looked at from three directions, forwards and backwards. A cube
// that is slow to solve one way is nearly always quick another way.
const VIEWS = [[], [['x', 1], ['y', 1]], [['x', 1], ['y', 1], ['x', 1], ['y', 1]]].map((r) => {
  const turn = applyMoves(SOLVED, r), back = inverseState(turn);
  const face = {};
  FACES.forEach((f, i) => { face[f] = FACES[(turn[CENTERS[i]] / 9) | 0]; });
  return { turn, back, face };
});

// Solve a cube held in the home position. Tries for maxLen, then settles for longer.
export function solve(state, { maxLen = 21, slice = 120 } = {}) {
  initSolver();
  const flipped = inverseState(state);
  for (let len = maxLen; len <= 30; len++) for (let k = 0; k < 6; k++) {
    const { turn, back, face } = VIEWS[k >> 1];
    const s = compose(compose(back, k & 1 ? flipped : state), turn);
    const r = search(toCubies(s), len, Date.now() + slice);
    if (r) { const m = toMoves(r).map(([f, a]) => [face[f], a]); return k & 1 ? invert(m) : m; }
  }
  throw new Error('no solution');
}
