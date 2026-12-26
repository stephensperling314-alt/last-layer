// Pieces shared by Learn and Practice.
import { h, pic, btn, sheet } from './ui.js';
import { SOLVED, caseState } from './cube.js';
import { cube3d, topView, YELLOW_TOP, WHITE_TOP } from './draw.js';
import { byId, algOf, allAlgs, sideNotes } from './cases.js';
import { prog } from './store.js';
import { caseScramble } from './engine.js';
import { openRescue } from './rescue.js';

export const holdNote = (white) => h('div.hold', pic(cube3d(SOLVED, { scheme: white ? WHITE_TOP : YELLOW_TOP, label: '' }), 'corner'), h('div', white ? 'White on top, green facing you.' : 'Yellow on top, green facing you. Start from a solved cube.'));

// Tap a move to mark your place.
export function moveGrid(text) {
  let at = -1;
  const cells = text.split(' ').map((m, i) => h('button.mv', { 'aria-label': `Move ${i + 1}: ${m}`, onclick: () => { at = at === i ? i - 1 : i; cells.forEach((c, k) => c.classList.toggle('done', k <= at)); } }, m));
  return h('div.moves', { class: cells.length > 15 ? 'many' : '' }, cells);
}
export function fetchScramble(id, state) { return caseScramble(state, allAlgs(byId[id], prog(id))); }

// The scramble step: hold, moves, what it should look like.
export function scrambleBlock(state, promise, onready) {
  const box = h('div', h('div.waiting', 'Making a scramble\u2026'));
  promise.then((text) => {
    box.replaceChildren(holdNote(), moveGrid(text), h('div.target', pic(cube3d(state, { label: 'How your cube should look after the scramble' })), h('p', 'After the scramble, your cube should look like this.')));
    onready?.(text);
  }, () => box.replaceChildren(h('div.waiting', h('div.stack', h('p', 'The scramble did not load.'), btn('Close the app and open it again', () => location.reload())))));
  return box;
}
export function messedUp(onfresh) {
  sheet((close) => [h('h2', 'Solve your cube first'), h('p.soft', 'Every drill starts from a solved cube. Solve it any way you like, then take a new scramble.'),
    btn('It\u2019s solved. New scramble', () => { close(); onfresh(); }, 'main'), btn('Show me how to solve it', () => { close(); openRescue(onfresh); }), btn('Cancel', close, 'quiet')]);
}
export const tiles = (chunks, { hidden = new Set(), current = -1, onpeek, small, big } = {}) => h('div.tiles', { class: small ? 'small-tiles' : big ? 'big-tiles' : '' }, chunks.map((c, i) => {
  if (!hidden.has(i)) return h('div.tile', { class: current < 0 ? '' : i === current ? 'on' : 'dim' }, c);
  return h('button.tile.gone', { 'aria-label': `Hidden part ${i + 1}. Tap to peek`, onclick: () => onpeek?.(i) });
}));
export const sideList = (state, set) => h('dl.sides', sideNotes(state, set).map(([side, what]) => [h('dt', side[0].toUpperCase() + side.slice(1)), h('dd', what)]));
export const casePic = (c, p = prog(c.id)) => topView(startState(c, p), c.set, { label: `${c.name} seen from above` });
export const startState = (c, p = prog(c.id)) => caseState(algOf(c, p).moves);
export const theCase = (c) => (c.set === 'PLL' ? `the ${c.name}` : c.name);
export const title = (c) => (c.nick ? `${c.name}, ${c.nick}` : c.name);
