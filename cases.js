// Turns case data into cube positions, chunks and plain-language hints.
import { parseAlg, algStr, moveStr, caseState, f2lSolved, oriented, ollKey, pllKey, compose, Upow, LL_PERMS, applyMoves, SOLVED, isSolved, toHome, SIDES, AlgError } from './cube.js';
import { CASES, GROUPS, BRIDGE } from './algs.js';
export { CASES, GROUPS, BRIDGE };

export const byId = Object.fromEntries(CASES.map((c) => [c.id, c]));
export const groupById = Object.fromEntries(GROUPS.map((g) => [g.id, g]));
export const inGroup = (gid) => CASES.filter((c) => c.group === gid);
export const plain = (alg) => alg.replace(/\|/g, ' ');

const keyIndex = new Map();
for (const c of CASES) { const s = caseState(plain(c.algs[0])); keyIndex.set(c.set === 'PLL' ? 'P' + pllKey(s) : 'O' + ollKey(s), c.id); }
// Which case is this? Null when that step is already done.
export const whichOll = (s) => keyIndex.get('O' + ollKey(s)) || null;
export const whichPll = (s) => keyIndex.get('P' + pllKey(s)) || null;

// Common hand patterns, used to split typed algorithms and to add a hint.
export const TRIGGERS = {
  "R U R' U'": 'The basic right-hand trigger. Right index pulls U, left index pulls U\u2019. You will use this one everywhere.',
  "R' F R F'": 'The sledgehammer. Keep your thumb on the front so F and F\u2019 are small flicks.',
  "R U R' U": 'The start of a Sune. Right index does both U turns.',
  "R U2 R'": 'Double flick U2: right index, then middle finger.',
  "R' U2 R": 'Double flick U2 while your right hand is down.',
  "L' U' L U": 'The basic trigger with your left hand.',
  "L' U' L U'": 'The start of a left-hand Antisune. Left index does both U\u2019 turns.',
  "R' U' R U'": 'The start of an Antisune. Left index does both U\u2019 turns.',
  "R U' R'": 'Take the front right pair out. Left index does U\u2019.',
  "R' U' R": 'Take the back right pair out. Left index does U\u2019.',
  "R U R'": 'Put a pair in. Right index does U.',
  "R' U R": 'Right hand goes down, index pulls U, right hand comes back.',
  "R U R' F'": 'Like the basic trigger, but it ends with a front turn. Push F\u2019 with your right index or thumb.',
  "U R U' R'": 'The basic trigger started one move later.',
  "U R U' r'": 'Like the basic trigger, but close with two layers.',
  "r U R' U'": 'The basic trigger, opened with two layers.',
  "r' F R F'": 'A sledgehammer opened with two layers.',
  "R U' R' U'": 'Both top turns go the same way. Left index, twice.',
  "R2 U' R' U'": 'Turn R2 in one motion, then two left index flicks.',
  "M2 U M2": 'Flick M2 from the back with ring, then middle finger.',
  "M2 U": 'Flick M2 from the back with ring, then middle finger.',
  "M2 U'": 'Flick M2 from the back with ring, then middle finger.',
  "D2": 'Turn the layer nearest your ring fingers. Left ring finger, twice.',
};
// Plain words for every move, held in front of you.
const WORDS = {
  R: ['right side up', 'right side, half turn', 'right side down'],
  L: ['left side down', 'left side, half turn', 'left side up'],
  U: ['top layer, front goes left', 'top layer, half turn', 'top layer, front goes right'],
  D: ['bottom layer, front goes right', 'bottom layer, half turn', 'bottom layer, front goes left'],
  F: ['front face, clockwise', 'front face, half turn', 'front face, counterclockwise'],
  B: ['back face, its top goes left', 'back face, half turn', 'back face, its top goes right'],
  r: ['two right layers up', 'two right layers, half turn', 'two right layers down'],
  l: ['two left layers down', 'two left layers, half turn', 'two left layers up'],
  u: ['two top layers, front goes left', 'two top layers, half turn', 'two top layers, front goes right'],
  d: ['two bottom layers, front goes right', 'two bottom layers, half turn', 'two bottom layers, front goes left'],
  f: ['two front layers, clockwise', 'two front layers, half turn', 'two front layers, counterclockwise'],
  b: ['two back layers, their top goes left', 'two back layers, half turn', 'two back layers, their top goes right'],
  M: ['middle slice down toward you', 'middle slice, half turn', 'middle slice up, away from you'],
  E: ['middle flat layer, front goes right', 'middle flat layer, half turn', 'middle flat layer, front goes left'],
  S: ['slice behind the front, clockwise', 'slice behind the front, half turn', 'slice behind the front, counterclockwise'],
  x: ['tip the whole cube back, front goes to the top', 'flip the whole cube over', 'tip the whole cube toward you, top comes to the front'],
  y: ['turn the whole cube, right side comes to the front', 'turn the whole cube around', 'turn the whole cube, left side comes to the front'],
  z: ['roll the whole cube to the right', 'roll the whole cube over', 'roll the whole cube to the left'],
};
export const moveWords = ([n, a]) => WORDS[n][a - 1];
export const MOVE_NAMES = Object.keys(WORDS);

const TRIGGER_MOVES = Object.keys(TRIGGERS).map((t) => t.split(' ')).filter((t) => t.length > 2).sort((a, b) => b.length - a.length);
export function toChunks(alg) {
  if (alg.includes('|')) return alg.split('|').map((c) => algStr(parseAlg(c))).filter(Boolean);
  if (/[()]/.test(alg)) return alg.split(/[()]/).map((c) => algStr(parseAlg(c))).filter(Boolean);
  const m = parseAlg(alg).map(moveStr), out = []; let loose = [];
  const flush = () => { while (loose.length) out.push(loose.splice(0, 4).join(' ')); };
  for (let i = 0; i < m.length;) {
    const hit = TRIGGER_MOVES.find((t) => t.every((x, k) => m[i + k] === x));
    if (hit) { flush(); out.push(hit.join(' ')); i += hit.length; } else loose.push(m[i++]);
  }
  flush();
  return out;
}

// The algorithm this person uses for a case.
export function algOf(c, prog) {
  const text = prog?.pick === 'custom' && prog.custom ? prog.custom : c.algs[prog?.pick || 0] || c.algs[0];
  const chunks = toChunks(text);
  return { text, chunks, moves: parseAlg(plain(text)) };
}
export const allAlgs = (c, prog) => [...c.algs, ...(prog?.custom ? [prog.custom] : [])].map(plain);

// Start position for Learn: the algorithm alone leaves the whole cube solved.
export const learnState = (moves) => caseState(moves);
// Start position for Practice: top turned at random, and for OLL a random PLL behind it.
export function practiceState(c, moves, rand, { randomPll = true } = {}) {
  let s = caseState(moves);
  if (c.set === 'OLL') { if (randomPll) s = compose(LL_PERMS[rand(LL_PERMS.length)], s); } else s = compose(Upow[rand(4)], s);
  return compose(s, Upow[rand(4)]);
}
// What is left after the case is solved with this algorithm from `state`.
export function afterwards(state, c, moves) {
  for (let a = 0; a < 4; a++) {
    const t = applyMoves(compose(state, Upow[a]), moves);
    const h = toHome(t);
    if (c.set === 'OLL' ? oriented(h) : pllKey(h) === SOLVED_PLL) return { setup: a, state: h };
  }
  return null;
}
const SOLVED_PLL = pllKey(SOLVED);
export const topTurn = (a) => ['', 'U', 'U2', "U'"][a];
// How to finish a cube whose top is all yellow: turn the top, run a PLL, turn the top.
export function finishFrom(state, progOf) {
  const id = whichPll(state);
  for (let a = 0; a < 4; a++) {
    if (!id) { if (isSolved(compose(state, Upow[a]))) return { id: null, before: '', after: topTurn(a) }; continue; }
    const alg = algOf(byId[id], progOf?.(id));
    const t = toHome(applyMoves(compose(state, Upow[a]), alg.moves));
    for (let b = 0; b < 4; b++) if (isSolved(compose(t, Upow[b]))) return { id, before: topTurn(a), alg, after: topTurn(b) };
  }
  return null;
}

// Does a typed algorithm work for this case?
export function checkAlg(c, text) {
  let moves;
  try { moves = parseAlg(plain(text)); } catch (e) { if (e instanceof AlgError) return { ok: false, why: `${e.message}. Use moves like R U R' U2 r M' x.` }; throw e; }
  if (!moves.length) return { ok: false, why: 'Type an algorithm first.' };
  if (moves.length > 40) return { ok: false, why: 'That is longer than 40 moves. Check it for a paste mistake.' };
  const s = caseState(moves);
  if (!f2lSolved(s)) return { ok: false, why: 'That breaks the first two layers. Check each move and its prime mark.' };
  if (c.set === 'PLL') {
    if (!oriented(s)) return { ok: false, why: 'That changes the yellow face, so it is not a PLL algorithm.' };
    const id = whichPll(s);
    if (id !== c.id) return { ok: false, why: id ? `That solves the ${byId[id].name}, not the ${c.name}.` : 'That leaves the cube as it was. It does not solve a case.' };
  } else {
    const id = whichOll(s);
    if (id !== c.id) return { ok: false, why: id ? `That solves ${byId[id].name}, not ${c.name}.` : 'That does not turn any yellow stickers up, so it is not an OLL algorithm.' };
  }
  return { ok: true, moves };
}

// How many times in a row brings a solved cube back to solved.
export function repeatCount(moves) {
  let s = SOLVED;
  for (let n = 1; n <= 24; n++) { s = applyMoves(s, moves); if (isSolved(s)) return n; }
  return 0;
}

// What each side shows right before you start this algorithm.
export function sideNotes(state, set) {
  const read = { front: SIDES.front, left: SIDES.left, right: SIDES.right.slice().reverse(), back: SIDES.back.slice().reverse() };
  const out = [];
  for (const side of ['front', 'left', 'right', 'back']) {
    const v = read[side].map((i) => (state[i] / 9) | 0);
    if (set === 'PLL') {
      const [a, b, c] = v;
      out.push([side, a === b && b === c ? 'bar' : a === c ? 'headlights' : a === b || b === c ? 'pair' : 'nothing']);
    } else {
      const k = v.map((x) => (x === 0 ? 1 : 0)).join('');
      out.push([side, { '000': 'no yellow', 111: 'yellow bar', 101: 'yellow headlights', 110: 'yellow pair', '011': 'yellow pair', '010': 'yellow middle', 100: 'one yellow', '001': 'one yellow' }[k]]);
    }
  }
  return out;
}
