// Learn tab: today's plan, the path, case pages and lessons.
import { h, put, pic, btn, iconBtn, openScreen, screenHead, body, dock, sheet, toast, keepAwake, ICON } from './ui.js';
import { CASES, GROUPS, BRIDGE, byId, groupById, inGroup, algOf, checkAlg, toChunks, plain, TRIGGERS, moveWords, repeatCount, learnState } from './cases.js';
import { parseAlg, moveStr, applyMoves, fromAlg } from './cube.js';
import { cube3d, topView } from './draw.js';
import { statusOf, isDue, dayNum } from './srs.js';
import { data, prog, saveCase, graduate, today, setting } from './store.js';
import { fmt } from './stats.js';
import { offline, installHint } from './offline.js';
import { openSettings } from './settings.js';
import { openDrill } from './practice.js';
import { casePic, startState, title, theCase, scrambleBlock, fetchScramble, messedUp, tiles, sideList } from './parts.js';

const BRIDGE_IDS = [...BRIDGE.edges, ...BRIDGE.corners];
export const isNew = (id) => statusOf(prog(id)) === 'new';
export function pathOrder() {
  const all = CASES.map((c) => c.id);
  return data.settings.bridge ? [...BRIDGE_IDS, ...all.filter((i) => !BRIDGE_IDS.includes(i))] : all;
}
export function nextCase(after) {
  const list = pathOrder().filter(isNew).filter((i) => i !== after);
  return list.find((i) => prog(i).lesson) || list[0] || null;
}
const STEPS = ['See it', 'Walk through it', 'Repeat it', 'Hide parts of it', 'From memory'];

// ---------- the tab ----------
export function learnView(root) {
  const due = CASES.filter((c) => isDue(prog(c.id))), id = nextCase(), c = id && byId[id], L = c && prog(id).lesson, learnt = today('learned'), done = learnt >= data.settings.perSession && !L;
  const count = (set) => CASES.filter((x) => x.set === set && !isNew(x.id)).length;
  put(root,
    h('div.head', h('h1', 'Today'), h('div.row', offline.chip(), iconBtn('gear', 'Settings', () => openSettings()))),
    installHint(),
    h('div.stack',
      due.length ? h('div.panel.stack', h('div.due', h('div.num', String(due.length)), h('div', h('h2', due.length === 1 ? 'review due' : 'reviews due'), h('p.soft.small', due.slice(0, 6).map((x) => x.short).join(', ') + (due.length > 6 ? ' and more' : '')))), btn('Start reviews', () => openDrill({ kind: 'due' }), 'main'))
        : h('div.panel', h('h2', 'No reviews due'), h('p.soft.small', CASES.some((x) => !isNew(x.id)) ? 'Extra practice is on the Practice tab.' : 'Cases show up here after you learn them.')),
      c ? h('div.panel.stack', h('div.today-new', pic(casePic(c)), h('div', h('p.soft.small', L ? 'Keep going' : done ? 'Next new case' : 'New case'), h('h2', title(c)), h('p.soft.small', L ? `Step ${L.step} of 5: ${STEPS[L.step - 1].toLowerCase()}` : done ? `You learned ${learnt} today. This one can wait for tomorrow.` : groupById[c.group].name))), btn(L ? 'Continue the lesson' : done ? 'Learn it today anyway' : `Learn ${theCase(c)}`, () => openLesson(id), due.length || done ? '' : 'main'))
        : h('div.panel', h('h2', 'You know all 78'), h('p.soft', 'Every PLL and OLL is learned. Keep up with your reviews.'))),
    bridgePanel(),
    ...['PLL', 'OLL'].map((set) => h('section.section', h('h2', set === 'PLL' ? 'PLL, all 21' : 'OLL, all 57'), h('p.soft.small', `${count(set)} of ${set === 'PLL' ? 21 : 57} learned. ${set === 'PLL' ? 'Puts the last layer in place once the top is yellow.' : 'Makes the whole top yellow in one go.'}`),
      GROUPS.filter((g) => g.set === set).map((g) => h('div', { style: 'margin-top:24px' }, h('h3', g.name), h('p.soft.small', g.blurb), h('div.cases', inGroup(g.id).map((x) => caseCard(x, x.id === id))))))),
    h('section.section', h('button.item', { style: 'border-radius:14px', onclick: openGuide }, h('div.grow', 'How to read the moves', h('div.sub', 'Every letter, with a picture')), pic(ICON.chev, 'chev'))));
}
const caseCard = (c, now) => { const s = statusOf(prog(c.id)); return h('button.case.press', { class: s + (now ? ' now' : ''), 'aria-label': `${title(c)}, ${s}`, onclick: () => openCase(c.id) }, pic(casePic(c)), c.short); };

function bridgePanel() {
  const known = BRIDGE_IDS.filter((i) => !isNew(i)).length; if (known === 9) return null;
  return h('section.section', h('button.item.press', { style: 'border-radius:14px', onclick: openBridge }, h('div.grow', h('b', 'Two-look OLL shortcut'), h('div.sub', data.settings.bridge ? `On. ${known} of 9 learned.` : 'Optional. Learn 9 algorithms and you can reach PLL in real solves before you know all 57.')), pic(ICON.chev, 'chev')));
}
function openBridge() {
  const scr = openScreen();
  const view = (id, top) => pic(topView(startState(byId[id]), 'EDGES', { label: top }));
  const draw = () => scr.set(screenHead('Two-look OLL', () => scr.close(), null, 'back'), body(h('div.stack',
    h('p', 'Turn the top yellow in two short steps instead of one. All nine algorithms are also full OLL cases, so nothing you learn here is wasted.'),
    h('h2', { style: 'margin-top:10px' }, '1. Make the cross'), h('p.soft', 'Look only at the edges. Ignore the corners.'),
    h('div.cases', { style: 'grid-template-columns:repeat(3,1fr);margin-top:0' },
      h('button.case', { onclick: () => openCase('O45') }, view('O45', 'A line of yellow edges'), 'Line: OLL 45'), h('button.case', { onclick: () => openCase('O44') }, view('O44', 'An L of yellow edges'), 'L: OLL 44'), h('div.case', view('O2', 'Only the yellow center'), 'Dot: 45, then 44')),
    h('div.note', 'Hold the L exactly like the picture: yellow edges on the right and front. For the dot, do OLL 45, then OLL 44 right after it without turning the top.'),
    h('h2', { style: 'margin-top:14px' }, '2. Turn the corners'), h('p.soft', 'The cross is made. One of these seven finishes the yellow top.'),
    h('div.cases', { style: 'margin-top:0' }, BRIDGE.corners.map((i) => caseCard(byId[i]))))),
    dock('', data.settings.bridge ? btn('Take these out of my plan', () => { setting('bridge', false); toast('Your plan is back to PLL first.'); scr.close(); }) : btn('Put these 9 next in my plan', () => { setting('bridge', true); toast('The 9 shortcut cases come next.'); scr.close(); }, 'main')));
  draw();
}

// ---------- one case ----------
export function openCase(id) {
  const scr = openScreen(), c = byId[id];
  const draw = () => {
    const p = prog(id), alg = algOf(c, p), st = statusOf(p), s = startState(c, p), T = (p.times || []).map((t) => t.cs), n = repeatCount(alg.moves);
    const stat = (v, k) => h('div', h('b', v), h('span', k));
    const algRow = (text, key) => h('button.item', { role: 'radio', 'aria-checked': String((p.pick || 0) === key), onclick: () => { saveCase(id, { pick: key }); draw(); } }, h('span.radio'), h('div.grow', tiles(toChunks(text), { small: true })));
    scr.set(screenHead(title(c), () => scr.close(), null, 'back'), body(
      h('div.see', pic(topView(s, c.set)), pic(cube3d(s))),
      h('p', c.tip), h('p.soft.small', { style: 'margin-top:14px' }, 'Right before you start, each side shows:'), sideList(s, c.set),
      h('section.section', { style: 'margin-top:24px' }, h('h2', 'Algorithm'), h('div', { style: 'margin-top:10px' }, tiles(alg.chunks)), n > 1 && n < 13 && h('p.soft.small', { style: 'margin-top:12px' }, `Do it ${n} times on a solved cube and it comes back solved.`)),
      st !== 'new' && h('section.section', { style: 'margin-top:26px' }, h('h2', { style: 'margin-bottom:12px' }, 'Your record'), h('div.figs', stat(st === 'mastered' ? 'Mastered' : 'Learning', 'status'), stat(p.bestCs ? fmt(p.bestCs) : '\u2013', 'best time'), stat(T.length ? fmt(Math.round(T.slice(-12).reduce((a, b) => a + b, 0) / Math.min(12, T.length))) : '\u2013', T.length > 1 ? `average of last ${Math.min(12, T.length)}` : 'average'), stat(String(p.total || 0), 'reps'), stat(p.srs.due <= dayNum() ? 'Today' : `${p.srs.due - dayNum()} d`, 'next review'), stat(p.recog?.seen ? `${Math.round((100 * p.recog.right) / p.recog.seen)}%` : '\u2013', 'named right'))),
      h('section.section', { style: 'margin-top:26px' }, h('h2', 'Pick your algorithm'), h('p.soft.small', { style: 'margin-bottom:10px' }, 'The picture turns to match the one you pick.'), h('div.list', { role: 'radiogroup' }, c.algs.map((a, i) => algRow(a, i)), p.custom && algRow(p.custom, 'custom')), btn(p.custom ? 'Change my own' : 'Type my own', () => typeAlg(c, draw), 'quiet'))),
    st === 'new' ? dock('', btn(p.lesson ? 'Continue the lesson' : 'Learn this case', () => { scr.close(); openLesson(id); }, 'main big')) : dock('two', btn('Lesson', () => { scr.close(); openLesson(id); }), btn('Drill it', () => { scr.close(); openDrill({ kind: 'one', id }); }, 'main')));
  };
  draw();
}
function typeAlg(c, done) {
  const p = prog(c.id); let keyboard = false;
  sheet((close) => {
    const field = h('input.field.alg-field', { value: '', autocapitalize: 'none', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', inputmode: 'none', placeholder: "R U R' U'", 'aria-label': 'Your algorithm' }); field.value = p.custom ? plain(p.custom) : '';
    const why = h('p.soft.small', 'Use brackets to split it into parts, like (R U R\u2019 U\u2019) (R\u2019 F R F\u2019).');
    const add = (k) => { const v = field.value; field.value = k === 'del' ? v.replace(/\s*\S$/, '') : /^['2()]$/.test(k) && k !== '(' ? v + k : v + (v && !/[\s(]$/.test(v) ? ' ' : '') + k; field.scrollLeft = 9999; };
    const names = { "'": 'prime', del: 'Delete' };
    const pad = h('div.keys', ['R', 'U', 'F', 'L', 'D', 'B', "'", '2', 'r', 'u', 'f', 'l', 'd', 'b', '(', ')', 'M', 'E', 'S', 'x', 'y', 'z', 'del'].map((k) => h('button', { 'aria-label': names[k] || k, onclick: () => add(k) }, k === 'del' ? '\u232B' : k === "'" ? '\u2032' : k)));
    return [h('h2', `Your algorithm for ${c.name}`), field, why, pad,
      btn('Check and use it', () => { const r = checkAlg(c, field.value); if (!r.ok) { why.textContent = r.why; why.style.color = '#ff9d94'; return; } saveCase(c.id, { custom: field.value.trim(), pick: 'custom' }); close(); done(); toast('It works. The cube simulator checked it.'); }, 'main'),
      h('div.row', btn(keyboard ? 'Use the keys above' : 'Use the phone keyboard', (e) => { keyboard = !keyboard; field.setAttribute('inputmode', keyboard ? 'text' : 'none'); e.target.textContent = keyboard ? 'Use the keys above' : 'Use the phone keyboard'; field.blur(); field.focus(); }, 'quiet'), btn('Cancel', close, 'quiet'))];
  });
}

// ---------- move guide ----------
function openGuide() {
  const scr = openScreen();
  const block = (names, head, text) => h('section', { style: 'margin-top:22px' }, h('h2', head), h('p.soft.small', { style: 'margin-bottom:10px' }, text), h('div.list', names.map((n) => h('div.item', h('div', { style: 'width:78px;flex:none' }, pic(cube3d(fromAlg(n), { label: `A solved cube after ${n}` }))), h('div.grow', h('h3', n), h('div.sub', moveWords([n, 1])))))));
  scr.set(screenHead('How to read the moves', () => scr.close(), null, 'back'), body(
    h('p', 'Each picture is a solved cube after that one move. A plain letter is a quarter turn, clockwise as if you were looking straight at that side.'),
    h('div.note', { style: 'margin-top:14px' }, h('b', 'R\u2019'), ' is the same turn backwards. ', h('b', 'R2'), ' is a half turn, either way.'),
    block(['R', 'L', 'U', 'D', 'F', 'B'], 'One layer', 'Capital letters turn one outside layer.'), block(['r', 'l', 'u', 'd', 'f', 'b'], 'Two layers', 'Small letters turn the outside layer and the middle one next to it.'), block(['M', 'E', 'S'], 'Middle slices', 'M goes the same way as L, E the same way as D, S the same way as F.'), block(['x', 'y', 'z'], 'Whole cube', 'Turn the whole cube in your hands. x goes the same way as R, y as U, z as F.'),
    h('section', { style: 'margin-top:26px' }, h('h2', 'Words in the tips'), h('div.words', { style: 'margin-top:10px' }, h('b', 'Bar'), h('span', 'All three stickers on a side match.'), h('b', 'Headlights'), h('span', 'The two corner stickers on a side match, but the middle one does not.'), h('b', 'Pair'), h('span', 'A corner sticker and the middle one next to it match.')))));
}

// ---------- the lesson ----------
const REPS = 3, STREAK = 3;
export function openLesson(id) {
  const c = byId[id]; keepAwake(true);
  const scr = openScreen(() => keepAwake(false));
  let L = { step: 1, rep: 0, streak: 0, ...prog(id).lesson };
  let phase = 'scramble', walk = 0, peeked = new Set(), sc = null, quick = false;
  const relearn = !isNew(id);
  const alg = algOf(c, prog(id)), state = learnState(alg.moves), chunks = alg.chunks, n = repeatCount(alg.moves);
  const save = () => saveCase(id, { lesson: { ...L } });
  const fresh = () => { sc = null; phase = 'scramble'; peeked = new Set(); draw(); };
  const step = (s) => { L = { step: s, rep: 0, streak: 0 }; quick = false; walk = 0; save(); fresh(); };
  const bad = () => messedUp(() => { if (L.step === 5) { L.streak = 0; save(); } fresh(); });
  const head = () => [screenHead(c.name, () => scr.close(), h('span.soft.small', `${L.step} of 5`)), h('div.steps', STEPS.map((_, i) => h('i', { class: i + 1 < L.step ? 'done' : i + 1 === L.step ? 'on' : '' })))];
  const lead = (text, sub) => h('div', { style: 'margin-bottom:14px' }, h('h2', text), sub && h('p.soft.small', { style: 'margin-top:4px' }, sub));

  function scrambleStep(text, sub, next) {
    sc ??= fetchScramble(id, state);
    const go = btn('It matches', () => { phase = 'do'; walk = 0; draw(); }, 'main big', { disabled: true });
    scr.set(...head(), body(lead(text, sub), scrambleBlock(state, sc, () => { go.disabled = false; })), dock('', next || null, go, btn('My cube got messed up', bad, 'quiet')));
  }
  const reps = (k, of) => h('div.dots', { role: 'img', 'aria-label': `${k} of ${of} done` }, Array.from({ length: of }, (_, i) => h('i', { class: i < k ? 'on' : '' })));

  function draw() {
    if (L.step === 1) {
      const kin = inGroup(c.group).filter((x) => x.id !== id).slice(0, 4);
      return scr.set(...head(), body(lead(title(c), groupById[c.group].name), h('div.see', pic(topView(state, c.set)), pic(cube3d(state))), h('p', c.tip), h('p.soft.small', { style: 'margin-top:14px' }, 'Right before you start, each side shows:'), sideList(state, c.set),
        kin.length > 0 && h('div', { style: 'margin-top:22px' }, h('h3', 'Similar cases'), h('div.cases', { style: 'margin-top:8px' }, kin.map((x) => h('div.case', pic(casePic(x)), x.short))))), dock('', btn('I can spot it', () => step(2), 'main big')));
    }
    if (L.step === 2) {
      if (phase === 'scramble') return scrambleStep('Set up the case', 'You will undo this scramble with the algorithm, one part at a time.');
      const done = chunks.slice(0, walk + 1).join(' '), now = applyMoves(state, parseAlg(done)), last = walk === chunks.length - 1, m = parseAlg(chunks[walk]), hint = TRIGGERS[chunks[walk]];
      return scr.set(...head(), body(tiles(chunks, { current: walk, small: true }), h('div.chunk', { class: chunks[walk].length > 12 ? 'long' : '' }, chunks[walk]), h('div.words', m.map((x) => [h('b', moveStr(x)), h('span', moveWords(x))])), hint && h('p.note', { style: 'margin-top:12px' }, hint), h('div.after', pic(cube3d(now, { label: 'The cube after this part' })), h('p', last ? 'After this part the whole cube is solved.' : 'After this part, your cube looks like this.'))),
        dock('two', btn('Back', () => { if (walk) walk--; else phase = 'scramble'; draw(); }), last ? btn('It\u2019s solved', () => step(3), 'main') : btn('Next part', () => { walk++; draw(); }, 'main'), btn('My cube got messed up', bad, 'quiet wide')));
    }
    if (L.step === 3) {
      if (quick) return scr.set(...head(), body(lead(`Do it ${n} times in a row`, `Start from a solved cube. After ${n} times it is solved again.`), tiles(chunks, { big: true })), dock('', btn(`Did all ${n}, it\u2019s solved`, () => step(4), 'main big'), btn('Use scrambles instead', () => { quick = false; fresh(); }, 'quiet')));
      if (phase === 'scramble') return scrambleStep('Do it with the algorithm showing', `Round ${L.rep + 1} of ${REPS}`, L.rep === 0 && n > 1 && n < 7 && btn(`Skip scrambles: repeat it ${n} times instead`, () => { quick = true; draw(); }, 'quiet'));
      return scr.set(...head(), body(h('div.row', { style: 'justify-content:space-between;margin-bottom:16px' }, h('h2', 'Go at your own speed'), reps(L.rep, REPS)), tiles(chunks, { big: true })), dock('', btn('It\u2019s solved', () => { L.rep++; if (L.rep >= REPS) return step(4); save(); fresh(); }, 'main big'), btn('My cube got messed up', bad, 'quiet')));
    }
    if (L.step === 4) {
      if (phase === 'scramble') return scrambleStep('Now with parts hidden', `Round ${L.rep + 1} of ${REPS}. Tap a hidden part to peek.`);
      const hidden = new Set(chunks.map((_, i) => i).filter((i) => !peeked.has(i) && (L.rep === 0 ? i % 2 === 1 : L.rep === 1 ? i % 2 === 0 : i > 0)));
      return scr.set(...head(), body(h('div.row', { style: 'justify-content:space-between;margin-bottom:16px' }, h('h2', 'Fill in the gaps'), reps(L.rep, REPS)), tiles(chunks, { hidden, big: true, onpeek: (i) => { peeked.add(i); draw(); } }), h('p.soft.small', { style: 'margin-top:14px' }, 'Tap a hidden part to peek.')), dock('', btn('It\u2019s solved', () => { L.rep++; if (L.rep >= REPS) return step(5); save(); fresh(); }, 'main big'), btn('My cube got messed up', bad, 'quiet')));
    }
    if (phase === 'scramble') return scrambleStep('From memory', `Three in a row without looking. ${L.streak} so far.`);
    if (phase === 'missed') return scr.set(...head(), body(lead('Look it over', 'Your count starts again at zero. That is normal.'), tiles(chunks, { big: true }), h('p.note', { style: 'margin-top:16px' }, 'Solve your cube before the next scramble.')), dock('', btn('Cube is solved. Try again', fresh, 'main big'), btn('Show me how to solve it', bad, 'quiet')));
    scr.set(...head(), body(h('div.row', { style: 'justify-content:space-between;margin-bottom:18px' }, h('h2', `Do ${theCase(c)}`), reps(L.streak, STREAK)), h('div', { style: 'width:62%;margin:10px auto' }, pic(topView(state, c.set, { arrows: false }))), h('p.soft.center', 'No peeking. The cube ends fully solved.')),
      dock('', btn('Solved from memory', () => { L.streak++; if (L.streak >= STREAK) { graduate(id); return finished(); } save(); fresh(); }, 'main big'), btn('I missed it or need to look', () => { L.streak = 0; save(); phase = 'missed'; draw(); }, 'quiet')));
  }
  function finished() {
    const next = nextCase(), more = today('learned') < data.settings.perSession;
    scr.set(screenHead(c.name, () => scr.close()), body(h('div.center', { style: 'padding-top:7vh' }, h('div', { style: 'width:52%;margin:0 auto 22px' }, pic(casePic(c))), h('h1', relearn ? 'Refreshed' : 'Learned'), h('p.soft', { style: 'margin-top:10px' }, relearn ? 'Three in a row from memory.' : 'Three in a row from memory. Your first review is tomorrow.'), !relearn && !more && h('p.soft', { style: 'margin-top:10px' }, 'That is enough new ones for today. Sleep does the rest.'))),
      dock('', next && more && !relearn && btn(`Next: ${byId[next].name}`, () => { scr.close(); openLesson(next); }, 'main big'), btn('Done', () => scr.close(), next && more && !relearn ? 'quiet' : 'main big')));
  }
  if (!prog(id).lesson) save();
  draw();
}
