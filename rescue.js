// Fix a messed up cube: paint what you see, get the moves that solve it.
import { h, pic, btn, openScreen, screenHead, body, dock, toast } from './ui.js';
import { SOLVED, SIDES, CENTERS, applyMoves, parseAlg } from './cube.js';
import { CF, EF } from './solver.js';
import { cube3d, YELLOW_TOP, COLOR_NAMES } from './draw.js';
import { moveGrid } from './parts.js';
import { solveCube } from './engine.js';

// Colors (0-5 for each of the 54 spots) to a cube state, or a reason it is impossible.
export function readCube(col) {
  for (let f = 0; f < 6; f++) { const n = col.filter((c) => c === f).length; if (n !== 9) return { why: `There are ${n} ${COLOR_NAMES[f]} stickers. There should be 9.` }; }
  const s = new Uint8Array(54); for (const c of CENTERS) s[c] = c;
  const place = (LIST, name) => {
    const used = new Set(), perm = []; let twist = 0;
    for (const pos of LIST) {
      const seen = pos.map((i) => col[i]), n = pos.length; let hit = -1, turn = 0;
      LIST.forEach((home, j) => { for (let k = 0; k < n; k++) if (home.every((x, m) => ((x / 9) | 0) === seen[(m + k) % n])) { hit = j; turn = k; } });
      if (hit < 0) return { why: `No ${name} has the colors ${seen.map((c) => COLOR_NAMES[c]).join(', ')}. Check that spot.` };
      if (used.has(hit)) return { why: `The ${seen.map((c) => COLOR_NAMES[c]).join(' and ')} ${name} is there twice.` };
      used.add(hit); perm.push(hit); twist += turn;
      LIST[hit].forEach((x, m) => { s[pos[(m + turn) % n]] = x; });
    }
    let odd = 0; for (let i = 0; i < perm.length; i++) for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) odd ^= 1;
    return { twist, odd };
  };
  const c = place(CF, 'corner'); if (c.why) return c;
  const e = place(EF, 'edge'); if (e.why) return e;
  if (c.twist % 3) return { why: 'One corner is twisted. Either a sticker is wrong here, or a corner turned in place on your cube. Twist it back by hand.' };
  if (e.twist % 2) return { why: 'One edge is flipped. Check the stickers. If they are right, a piece popped out and went back in the wrong way.' };
  if (c.odd !== e.odd) return { why: 'Two pieces are swapped, which turning alone cannot do. Check the stickers. If they are right, two pieces were put back in the wrong spots.' };
  return { state: s };
}
const FACE_NOTES = [['Yellow face', 'Blue is at the top edge.'], ['Orange face', 'Yellow is at the top edge.'], ['Green face', 'Yellow is at the top edge.'], ['White face', 'Green is at the top edge.'], ['Red face', 'Yellow is at the top edge.'], ['Blue face', 'Yellow is at the top edge.']];
const ORDER = [0, 2, 1, 5, 4, 3];

export function openRescue(onsolved) {
  const scr = openScreen(); let whole = false, page = 0, color = 0;
  const topSpots = [0, 1, 2, 3, 5, 6, 7, 8, ...SIDES.back, ...SIDES.front, ...SIDES.left, ...SIDES.right];
  let col; const blank = () => { col = Array.from(SOLVED, (_, i) => (i / 9) | 0); for (let i = 0; i < 54; i++) if (whole ? !CENTERS.includes(i) : topSpots.includes(i)) col[i] = -1; };
  blank();
  const cell = (i, cls = '') => { const b = h('button', { class: cls + (CENTERS.includes(i) ? ' lock' : ''), 'aria-label': col[i] < 0 ? 'Empty sticker' : COLOR_NAMES[col[i]], onclick: () => { if (CENTERS.includes(i)) return; col[i] = col[i] === color ? -1 : color; draw(); } }); if (col[i] >= 0) b.style.background = YELLOW_TOP[col[i]]; return b; };
  const palette = () => h('div.dock.colors', [0, 2, 1, 5, 4, 3].map((c) => { const b = h('button', { 'aria-label': `Paint ${COLOR_NAMES[c]}`, 'aria-pressed': String(c === color), onclick: () => { color = c; draw(); } }); b.style.background = YELLOW_TOP[c]; return b; }));
  const done = () => (whole ? col : topSpots.map((i) => col[i])).every((c) => c >= 0);
  const solve = async () => {
    const r = readCube(col); if (r.why) return toast(r.why, { ms: 9000 });
    if (r.state.every((v, i) => v === i)) { toast('That cube is already solved.'); return; }
    const text = await solveCube(r.state).catch(() => null); if (!text) return toast('That did not work. Try again.');
    scr.set(screenHead('Solve it', () => { draw(); }, null, 'back'), body(h('div.hold', pic(cube3d(r.state), 'corner'), h('div', 'Yellow on top, green facing you. Do these moves and the cube is solved.')), moveGrid(text), h('div.target', pic(cube3d(r.state)), h('p', 'Before the first move, your cube should look like this.'))), dock('', btn('It\u2019s solved', () => { scr.close(); onsolved?.(); }, 'main big'), btn('It didn\u2019t work. Check my stickers', draw, 'quiet')));
  };
  function draw() {
    const head = screenHead('Fix my cube', () => scr.close());
    if (!whole) {
      const sq = (r, c) => { const s = SIDES; if (r === 0 && c > 0 && c < 4) return cell(s.back[c - 1], 'side'); if (r === 4 && c > 0 && c < 4) return cell(s.front[c - 1], 'side'); if (c === 0 && r > 0 && r < 4) return cell(s.left[r - 1], 'side'); if (c === 4 && r > 0 && r < 4) return cell(s.right[r - 1], 'side'); if (r % 4 === 0 || c % 4 === 0) return h('span'); return cell((r - 1) * 3 + c - 1); };
      const grid = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) grid.push(sq(r, c));
      scr.set(head, body(h('p', 'Solve the first two layers, then hold yellow on top and green facing you. Pick a color below and tap the stickers you see.'), h('div.paint', grid), h('p.soft.small.center', 'Looking down at the top. Green side is at the bottom.')), palette(), dock('', btn('Get the moves', solve, 'main', { disabled: !done() }), btn('My first two layers are messed up too', () => { whole = true; page = 0; blank(); draw(); }, 'quiet')));
    } else {
      const f = ORDER[page], last = page === 5, full = Array.from({ length: 9 }, (_, k) => col[f * 9 + k]).every((c) => c >= 0);
      scr.set(head, body(h('p', `${FACE_NOTES[f][0]} (${page + 1} of 6). ${FACE_NOTES[f][1]}`), h('p.soft.small', 'Turn the whole cube to look straight at this face.'), h('div.paint.face', Array.from({ length: 9 }, (_, k) => cell(f * 9 + k)))), palette(), dock('two', btn('Back', () => { if (page) page--; else { whole = false; blank(); } draw(); }), last ? btn('Get the moves', solve, 'main', { disabled: !done() }) : btn('Next face', () => { page++; draw(); }, 'main', { disabled: !full })));
    }
  }
  draw();
}
