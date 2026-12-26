// Practice tab: drills, ratings, naming quiz and the progress grid.
import { h, put, pic, btn, openScreen, screenHead, body, dock, toast, keepAwake, seg, toggle, ICON } from './ui.js';
import { CASES, GROUPS, byId, groupById, inGroup, algOf, practiceState, afterwards, finishFrom } from './cases.js';
import { cube3d, topView } from './draw.js';
import { statusOf, isDue, weakness, gapText, dayNum, RATINGS } from './srs.js';
import { data, prog, setting, recordRep, recordRecog } from './store.js';
import { fmt } from './stats.js';
import { attachClock } from './clock.js';
import { casePic, title, theCase, scrambleBlock, fetchScramble, messedUp, tiles, startState } from './parts.js';
import { openCase } from './learn.js';

const rand = (n) => { const b = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(b); while (b[0] >= top); return b[0] % n; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const learned = () => CASES.filter((c) => prog(c.id).srs).map((c) => c.id);
const weakest = () => learned().sort((a, b) => weakness(prog(b)) - weakness(prog(a))).slice(0, 8);

export function practiceView(root) {
  const due = CASES.filter((c) => isDue(prog(c.id))).length, known = learned(), S = data.settings, tally = { new: 0, learning: 0, mastered: 0 };
  for (const c of CASES) tally[statusOf(prog(c.id))]++;
  const line = (name, sub, onclick, off) => h('button.item.press', { onclick, disabled: !!off, style: off ? 'opacity:.5' : '' }, h('div.grow', name, h('div.sub', sub)), pic(ICON.chev, 'chev'));
  const needs = 'Learn a case first';
  put(root, h('div.head', h('h1', 'Practice')),
    btn(due ? `Start ${due} due today` : 'Nothing due today', () => openDrill({ kind: 'due' }), due ? 'main big' : 'big', { disabled: !due }),
    h('div.list', { style: 'margin-top:14px' },
      line('One case on repeat', byId[S.drillCase] ? title(byId[S.drillCase]) : 'Pick a case', () => pickCase((id) => { setting('drillCase', id); openDrill({ kind: 'one', id }); })),
      line('A group', groupById[S.drillGroup]?.name || 'Pick a group', () => pickGroup((g) => { setting('drillGroup', g); openDrill({ kind: 'group', group: g }); })),
      line('All learned cases', known.length ? `${known.length} ${known.length === 1 ? 'case' : 'cases'}, mixed` : needs, () => openDrill({ kind: 'all' }), !known.length),
      line('Weakest cases', known.length ? weakest().map((i) => byId[i].short).join(', ') : needs, () => openDrill({ kind: 'weak' }), !known.length),
      line('Name the case, no cube', 'See it from a normal angle and name it', openQuiz)),
    h('div.list', { style: 'margin-top:14px' }, toggle('Time each rep', null, S.practiceTimer, (v) => setting('practiceTimer', v))),
    h('section.section', h('h2', 'Progress'), h('div.legend', h('span', h('i.cell'), `${tally.new} new`), h('span', h('i.cell.learning'), `${tally.learning} learning`), h('span', h('i.cell.mastered'), `${tally.mastered} mastered`)),
      ['PLL', 'OLL'].map((set) => [h('h3', { style: 'margin-top:18px' }, set), h('div.grid78', CASES.filter((c) => c.set === set).sort((a, b) => (set === 'OLL' ? a.short - b.short : 0)).map((c) => { const s = statusOf(prog(c.id)); return h('button.cell', { class: s, 'aria-label': `${c.name}, ${s}`, onclick: () => openCase(c.id) }, c.short); }))]),
      h('p.soft.small', { style: 'margin-top:14px' }, 'A case is mastered once its reviews are three weeks apart.')));
}
function pickCase(done) {
  const scr = openScreen();
  scr.set(screenHead('Pick a case', () => scr.close(), null, 'back'), body(GROUPS.map((g) => h('div', { style: 'margin-bottom:22px' }, h('h3', g.name), h('div.cases', inGroup(g.id).map((c) => h('button.case', { class: statusOf(prog(c.id)), 'aria-label': title(c), onclick: () => { scr.close(); done(c.id); } }, pic(casePic(c)), c.short)))))));
}
function pickGroup(done) {
  const scr = openScreen();
  scr.set(screenHead('Pick a group', () => scr.close(), null, 'back'), body(['PLL', 'OLL'].map((set) => [h('h3', { style: 'margin:6px 0 8px' }, set), h('div.list', { style: 'margin-bottom:22px' }, GROUPS.filter((g) => g.set === set).map((g) => { const l = inGroup(g.id), n = l.filter((c) => prog(c.id).srs).length; return h('button.item', { onclick: () => { scr.close(); done(g.id); } }, h('div.grow', g.name, h('div.sub', `${l.length} cases, ${n} learned`)), pic(ICON.chev, 'chev')); }))])));
}

// ---------- drills ----------
export function openDrill({ kind, id, group }) {
  const pool = { due: () => CASES.filter((c) => isDue(prog(c.id))).map((c) => c.id), one: () => [id], group: () => inGroup(group).map((c) => c.id), all: learned, weak: weakest }[kind]();
  if (!pool.length) { toast('Nothing to drill yet. Learn a case first.'); return; }
  const name = { due: 'Due today', one: 'On repeat', group: groupById[group]?.name, all: 'All learned', weak: 'Weakest' }[kind];
  let bag = shuffle(pool), cur = null, ahead = null, phase = 'scramble', cs = 0, count = 0, clock = null; const log = [];
  keepAwake(true);
  const scr = openScreen(() => { clock?.destroy(); keepAwake(false); });
  const make = (cid) => { const c = byId[cid], alg = algOf(c, prog(cid)), state = practiceState(c, alg.moves, rand, { randomPll: data.settings.randomPll }); const sc = fetchScramble(cid, state); sc.catch(() => {}); return { c, alg, state, sc }; };
  const draw1 = () => { // next case id, never the same twice in a row unless it is the only one
    if (!bag.length) { if (kind === 'due') return null; bag = shuffle(kind === 'weak' ? weakest() : pool); if (bag.length > 1 && bag[0] === cur?.c.id) bag.push(bag.shift()); }
    return bag.shift();
  };
  const next = () => { clock?.destroy(); clock = null; const a = ahead && (kind !== 'due' || ahead.c.id) ? ahead : null; ahead = null; if (!a) { const n = draw1(); if (!n) return finish(); cur = make(n); } else cur = a; phase = 'scramble'; cs = 0; draw(); };
  const preload = () => { if (ahead) return; const n = draw1(); if (n) ahead = make(n); };
  const redo = () => { clock?.destroy(); clock = null; cur = make(cur.c.id); phase = 'scramble'; cs = 0; draw(); };
  const left = () => (kind === 'due' ? `${bag.length + (ahead ? 1 : 0) + 1} left` : `${count} done`);
  const head = () => screenHead(name, () => (count ? finish() : scr.close()), h('span.soft.small.num', left()));

  function draw() {
    const { c, alg, state, sc } = cur, p = prog(c.id);
    if (phase === 'scramble') {
      const go = btn('It matches', () => { phase = 'go'; draw(); }, 'main big', { disabled: true });
      return scr.set(head(), body(scrambleBlock(state, sc, () => { go.disabled = false; })), dock('', go, btn('My cube got messed up', () => messedUp(redo), 'quiet')));
    }
    if (phase === 'go') {
      preload();
      const what = c.set === 'PLL' ? 'Which PLL is it?' : 'Which OLL is it?';
      if (data.settings.practiceTimer) {
        const pad = h('div', { style: 'flex:1;display:flex;flex-direction:column;touch-action:none' }, h('div.center', { style: 'padding:6px 18px' }, h('h2', what), h('p.soft', { style: 'margin-top:6px' }, 'Turn the top to where you know it, then do your algorithm.')), h('div.t-mid', h('div.t-time', fmt(0)), h('p.t-tip', 'Hold anywhere until it turns green.'), h('p.t-tip', 'Let go to start, tap to stop.')));
        scr.set(head(), pad, dock('', btn('Skip the timer and reveal', () => { cs = 0; phase = 'rate'; clock.destroy(); clock = null; draw(); }), btn('My cube got messed up', () => messedUp(redo), 'quiet')));
        clock = attachClock(pad, { hold: () => data.settings.holdMs, onDone: (r) => { cs = r.cs; phase = 'stopped'; clock.destroy(); clock = null; draw(); } });
        return;
      }
      return scr.set(head(), body(h('div.center', { style: 'padding-top:16vh' }, h('h1', what), h('p.soft', { style: 'margin-top:12px' }, 'Turn the top to where you know it, do your algorithm, then check yourself.'))), dock('', btn('Reveal', () => { phase = 'rate'; draw(); }, 'main big'), btn('My cube got messed up', () => messedUp(redo), 'quiet')));
    }
    if (phase === 'stopped') return scr.set(head(), body(h('div.center', { style: 'padding-top:20vh' }, h('div.t-time', fmt(cs)), h('p.soft', { style: 'margin-top:14px' }, 'Do you know which one it was?'))), dock('', btn('Reveal', () => { phase = 'rate'; draw(); }, 'main big'), btn('My cube got messed up', () => messedUp(redo), 'quiet')));
    // rate
    preload();
    const T = (p.times || []).map((t) => t.cs), after = afterwards(state, c, alg.moves), end = after && finishFrom(after.state, prog), rest = [];
    if (end) {
      if (end.id) rest.push(h('p.small', 'You should have the ', h('b', { style: 'color:var(--ink)' }, byId[end.id].name), ' left. To solve the cube:'), h('div', { style: 'margin-top:8px' }, tiles([end.before, ...end.alg.chunks, end.after].filter(Boolean), { small: true })));
      else rest.push(h('p.small', end.after ? 'Turn the top layer to finish, and the cube is solved.' : 'The cube is solved.'));
    }
    const today = dayNum();
    scr.set(head(), body(h('div.see', pic(topView(startState(c, p), c.set)), h('div', h('h2', title(c)), cs ? h('p.num', { style: 'margin-top:8px;font-size:26px;font-weight:800' }, fmt(cs)) : null, T.length ? h('p.soft.small', `Best ${fmt(p.bestCs)}. Average ${fmt(Math.round(T.slice(-12).reduce((a, b) => a + b, 0) / Math.min(12, T.length)))}.`) : null)),
      tiles(alg.chunks), h('div.note', { style: 'margin-top:16px' }, rest, h('button.link', { style: 'min-height:40px', onclick: () => messedUp(() => {}) }, 'My cube got messed up'))),
      h('div.center.soft.small', { style: 'padding:6px 18px 0' }, 'How did that go?'),
      dock('rates', RATINGS.map((r) => h('button.rate', { class: r, onclick: () => rateIt(r) }, r[0].toUpperCase() + r.slice(1), h('small', p.srs ? gapText(p.srs, r, today) : 'not learned')))));
  }
  function rateIt(r) {
    const cid = cur.c.id; recordRep(cid, r, cs || null); log.push({ id: cid, r, cs }); count++;
    if (r === 'again' && kind === 'due') bag.splice(Math.min(2, bag.length), 0, cid);
    else if (r === 'again' && kind !== 'one' && pool.length > 1) bag.splice(Math.min(3, bag.length), 0, cid);
    next();
  }
  function finish() {
    clock?.destroy(); clock = null;
    const T = log.filter((x) => x.cs).map((x) => x.cs), rough = [...new Set(log.filter((x) => x.r === 'again' || x.r === 'hard').map((x) => x.id))];
    scr.set(screenHead(name, () => scr.close()), body(h('div', { style: 'padding-top:6vh' }, h('h1', kind === 'due' && !bag.length && !ahead ? 'Reviews done' : 'Nice work'), h('div.figs', { style: 'margin-top:22px' }, h('div', h('b', String(count)), h('span', count === 1 ? 'rep' : 'reps')), h('div', h('b', T.length ? fmt(Math.round(T.reduce((a, b) => a + b, 0) / T.length)) : '\u2013'), h('span', 'average')), h('div', h('b', T.length ? fmt(Math.min(...T)) : '\u2013'), h('span', 'best'))),
      rough.length > 0 && h('div', { style: 'margin-top:28px' }, h('h3', 'Give these more time'), h('div.cases', rough.map((i) => h('button.case', { onclick: () => openCase(i) }, pic(casePic(byId[i])), byId[i].short)))))), dock('', btn('Done', () => scr.close(), 'main big')));
  }
  next();
}

// ---------- naming quiz ----------
export function openQuiz() {
  const scr = openScreen(); let right = 0, seen = 0, last = null, q = null, picked = null, t0 = 0;
  const sets = { PLL: () => CASES.filter((c) => c.set === 'PLL'), OLL: () => CASES.filter((c) => c.set === 'OLL'), known: () => learned().map((i) => byId[i]) };
  const ask = () => {
    let list = sets[data.settings.recogSet](); if (list.length < 1) { setting('recogSet', 'PLL'); list = sets.PLL(); toast('Learn a case first. Showing all PLLs.'); }
    let c; do c = list[rand(list.length)]; while (list.length > 1 && c.id === last); last = c.id;
    const s = practiceState(c, algOf(c, {}).moves, rand), kin = shuffle(inGroup(c.group).filter((x) => x.id !== c.id)), others = shuffle(CASES.filter((x) => x.set === c.set && x.group !== c.group));
    q = { c, s, opts: shuffle([c, ...kin.slice(0, 2), ...others].slice(0, 4)) }; picked = null; t0 = performance.now(); draw();
  };
  const answer = (c) => { if (picked) return; picked = c; seen++; const ok = c.id === q.c.id; if (ok) right++; recordRecog(q.c.id, ok, performance.now() - t0); draw(); };
  function draw() {
    const { c, s, opts } = q;
    scr.set(screenHead('Name the case', () => scr.close(), h('span.soft.small.num', seen ? `${right} of ${seen}` : '')),
      body(picked ? [h('div.see', pic(cube3d(s)), pic(topView(startState(c), c.set))), h('h2', `${picked.id === c.id ? 'Yes, it is' : 'It is'} ${c.set === 'PLL' ? theCase(c) : title(c)}`), h('p', { style: 'margin-top:8px' }, c.tip), h('div', { style: 'margin-top:14px' }, tiles(algOf(c, prog(c.id)).chunks, { small: true }))]
        : [seg([['PLL', 'PLL'], ['OLL', 'OLL'], ['known', 'Learned']], data.settings.recogSet, (v) => { setting('recogSet', v); ask(); }), h('div', { style: 'width:78%;margin:22px auto 0' }, pic(cube3d(s, { label: 'A cube with an unsolved top layer' })))]),
      dock('choices', opts.map((o) => h('button.choice', { disabled: !!picked, class: picked ? (o.id === c.id ? 'right' : o.id === picked.id ? 'wrong' : '') : '', onclick: () => answer(o) }, o.name, o.nick && h('small', o.nick)))), picked ? dock('', btn('Next', ask, 'main big')) : null);
  }
  ask();
}
