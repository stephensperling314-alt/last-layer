// Timer tab, sessions, solve details and the Stats tab.
import { h, put, pic, btn, iconBtn, sheet, toast, seg, ask, openScreen, screenHead, body, ICON, $ } from './ui.js';
import { fromAlg } from './cube.js';
import { cube3d, WHITE_TOP } from './draw.js';
import { data, setting, saveSolve, deleteSolve, saveSession, deleteSession, restoreSession, newId } from './store.js';
import { nextScramble, fill } from './engine.js';
import { attachClock } from './clock.js';
import { result, current, rolling, best, summary, fmt, fmtSolve, DNF } from './stats.js';
import { solveChart } from './chart.js';
import { openSettings } from './settings.js';
import { offline } from './offline.js';

let scramble = null, asking = false, lastId = null, clock = null, redraw = () => {};
const session = () => data.sessions.find((s) => s.id === data.settings.session) || data.sessions[0];
const mine = () => data.solves.filter((s) => s.session === session().id);
async function deal() { if (asking) return; asking = true; try { scramble = await nextScramble(); } finally { asking = false; } redraw(); }

export function timerView(root) {
  const scr = h('div.t-scr'), pic3 = h('div.t-pic'), mid = h('div.t-mid'), acts = h('div.t-acts'), avgs = h('div.t-avgs'), name = h('span');
  const pad = h('div.timer', h('div.t-top', h('button.pill', { 'aria-label': 'Change session', onclick: openSessions }, name, pic(ICON.down, 'chev')), h('div.row', { style: 'gap:2px' }, h('button.link', { style: 'padding:0 10px', onclick: () => { scramble = null; redraw(); deal(); } }, 'New scramble'), iconBtn('gear', 'Settings', openSettings))),
    scr, pic3, h('div.t-hold', 'White top, green front'), mid, acts, avgs);
  root.classList.add('fixed'); root.append(pad);
  redraw = () => {
    if (!pad.isConnected) return;
    name.textContent = session().name; scr.textContent = scramble || 'Making a scramble\u2026'; pic3.innerHTML = scramble ? cube3d(fromAlg(scramble), { scheme: WHITE_TOP, label: 'The cube after this scramble' }) : '';
    const list = mine(), T = list.map(result), s = list.find((x) => x.id === lastId), text = s ? fmt(result(s)) : fmt(0);
    mid.replaceChildren(h('div.t-time', { class: text.length > 5 ? 'long' : '' }, text), h('p.t-tip', s ? extra(s) : data.settings.inspection ? 'Tap to start inspection.' : 'Hold anywhere until it turns green, then let go.'));
    acts.replaceChildren(...(s ? [btn('+2', () => { saveSolve({ ...s, plus2: !s.plus2, dnf: false }); redraw(); }, '', { 'aria-pressed': String(!!s.plus2) }), btn('DNF', () => { s.insp === 'dnf' ? saveSolve({ ...s, insp: 0, dnf: false }) : saveSolve({ ...s, dnf: !s.dnf, plus2: false }); redraw(); }, '', { 'aria-pressed': String(result(s) === DNF) }), btn('Note', () => openSolve(s.id, redraw)), btn('Delete', () => remove(s.id, redraw))] : [h('div', { style: 'height:54px' })]));
    const fig = (v, k) => h('div', h('b', v), h('span', k));
    avgs.replaceChildren(fig(fmt(current(T, 5)), 'ao5'), fig(fmt(current(T, 12)), 'ao12'), fig(fmt(current(T, 100)), 'ao100'), fig(String(T.length), T.length === 1 ? 'solve' : 'solves'));
  };
  clock = attachClock(pad, { hold: () => data.settings.holdMs, inspection: () => data.settings.inspection, sounds: () => data.settings.sounds, enabled: () => !!scramble && !$('.shade') && !$('.screen'),
    onDone: ({ cs, insp }) => {
      const before = mine().map(result), s = { id: newId(), session: session().id, at: Date.now(), cs, insp: insp || 0, plus2: false, dnf: false, scramble, note: '' };
      saveSolve(s); lastId = s.id; const r = result(s), old = best(before.filter((t) => t !== DNF));
      scramble = null; redraw(); deal(); if (old !== null && r < old) toast(`New best single: ${fmt(r)}`);
    } });
  redraw(); if (!scramble) deal();
  return () => { clock.destroy(); clock = null; redraw = () => {}; root.classList.remove('fixed'); };
}
const extra = (s) => (s.insp === 2 ? (result(s) === DNF ? '' : `${fmtSolve(s)}. Started late: +2.`) : s.insp === 'dnf' ? 'Started after 17 seconds of inspection. Tap DNF to clear it.' : s.plus2 || s.dnf ? fmtSolve(s) : s.note || 'Hold anywhere for the next one.');
function remove(id, after) { const s = data.solves.find((x) => x.id === id); if (!s) return; deleteSolve(id); after(); toast(`Deleted ${fmt(result(s))}.`, { action: 'Undo', ms: 8000, onAction: () => { saveSolve(s); after(); document.dispatchEvent(new Event('home')); } }); }

export function openSolve(id, after) {
  sheet((close, draw) => {
    const s = data.solves.find((x) => x.id === id); if (!s) return [btn('Close', close)];
    const change = (p) => { saveSolve({ ...data.solves.find((x) => x.id === id), ...p }); draw(); after(); };
    const note = h('textarea.field', { rows: 2, placeholder: 'What happened in this solve?', 'aria-label': 'Note', onchange: (e) => saveSolve({ ...data.solves.find((x) => x.id === id), note: e.target.value }) }); note.value = s.note || '';
    return [h('div.row', h('h1.num.grow', fmtSolve(s)), iconBtn('close', 'Close', () => { note.blur(); close(); after(); })), h('p.soft.small', new Date(s.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })),
      h('div.t-acts', { style: 'grid-template-columns:repeat(3,1fr)' }, btn('No penalty', () => change({ plus2: false, dnf: false, insp: 0 }), '', { 'aria-pressed': String(!s.plus2 && !s.dnf && !s.insp) }), btn('+2', () => change({ plus2: !s.plus2, dnf: false }), '', { 'aria-pressed': String(!!s.plus2) }), btn('DNF', () => change({ dnf: !s.dnf, plus2: false, insp: s.insp === 'dnf' ? 0 : s.insp }), '', { 'aria-pressed': String(result(s) === DNF) })),
      s.insp ? h('p.note', s.insp === 2 ? 'Includes +2 for starting after 15 seconds of inspection.' : 'DNF for starting after 17 seconds of inspection.') : null, note,
      h('div.note', h('div', { style: 'font:650 18px/1.45 var(--round);color:var(--ink);user-select:text;-webkit-user-select:text' }, s.scramble), h('div', { style: 'width:104px;margin:10px auto 0' }, pic(cube3d(fromAlg(s.scramble), { scheme: WHITE_TOP })))),
      btn('Delete this solve', () => { close(); remove(id, after); }, 'danger')];
  }, { onClose: () => setTimeout(after, 0) });
}
export function openSessions() {
  const name = (title, value, save) => sheet((close) => { const f = h('input.field', { maxlength: 40, 'aria-label': 'Session name', placeholder: 'Session name', enterkeyhint: 'done' }); f.value = value; const ok = () => { const v = f.value.trim(); if (!v) { f.focus(); return; } close(); save(v); }; f.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); }); return [h('h2', title), f, btn('Save', ok, 'main'), btn('Cancel', close, 'quiet')]; });
  const refresh = () => { lastId = null; redraw(); document.dispatchEvent(new Event('home')); };
  sheet((close, draw) => [h('h2', 'Sessions'), h('div.list', { role: 'radiogroup' }, data.sessions.map((s) => { const n = data.solves.filter((x) => x.session === s.id).length; return h('button.item', { role: 'radio', 'aria-checked': String(s.id === session().id), onclick: () => { setting('session', s.id); close(); refresh(); } }, h('span.radio'), h('div.grow', s.name, h('div.sub', `${n} ${n === 1 ? 'solve' : 'solves'}`))); })),
    btn('New session', () => { close(); name('New session', '', (v) => { const s = { id: newId(), name: v, at: Date.now() }; saveSession(s); setting('session', s.id); refresh(); }); }, 'main'),
    h('div.row', btn('Rename this one', () => { close(); const s = session(); name('Rename session', s.name, (v) => { saveSession({ ...s, name: v }); refresh(); }); }), data.sessions.length > 1 && btn('Delete it', () => { close(); const s = session(), n = mine().length; ask(`Delete ${s.name}?`, n ? `Its ${n} ${n === 1 ? 'solve goes' : 'solves go'} with it.` : 'It has no solves.', 'Delete session', () => { const gone = deleteSession(s.id); setting('session', data.sessions[0].id); refresh(); toast(`Deleted ${s.name}.`, { action: 'Undo', ms: 10000, onAction: () => { restoreSession(gone); setting('session', s.id); refresh(); } }); }, { danger: true }); }, 'danger')), btn('Close', close, 'quiet')]);
}

// ---------- Stats tab ----------
let scope = 'session', shown = 40, range = 0;
export function statsView(root) {
  const draw = () => {
    const all = scope === 'all', list = all ? data.solves : mine(), T = list.map(result), S = summary(T), groups = all ? data.sessions.map((x) => data.solves.filter((s) => s.session === x.id).map(result)) : [T];
    const top = (n) => best(groups.map((g) => best(rolling(g, n)))), fig = (v, k) => h('div', h('b', v), h('span', k));
    const view = range && T.length > range ? T.slice(-range) : T, chart = h('div', { style: 'margin-top:8px' });
    const overall = summary(data.solves.map(result));
    root.replaceChildren(); put(root, h('div.head', h('h1', 'Stats'), h('div.row', offline.chip(), iconBtn('gear', 'Settings', openSettings))), seg([['session', session().name], ['all', 'All sessions']], scope, (v) => { scope = v; shown = 40; draw(); }), h('div', { style: 'height:20px' }),
      ...(T.length ? [
        h('div.figs', fig(fmt(S.best), 'best single'), fig(fmt(S.mean), all ? 'overall average' : 'session average'), fig(S.sd === null ? '\u2013' : fmt(Math.round(S.sd)), 'std deviation'), fig(String(S.count), S.count === 1 ? 'solve' : 'solves'), fig(String(S.dnf), S.dnf === 1 ? 'DNF' : 'DNFs'), !all ? fig(fmt(overall.mean), 'overall average') : null),
        S.dnf > 0 && h('p.soft.small', { style: 'margin-top:10px' }, 'The session and overall averages use finished solves only. ao5, ao12 and ao100 count a DNF as the worst time.'),
        h('table.avgs', { style: 'margin-top:20px' }, h('thead', h('tr', h('th', ''), h('th', all ? '' : 'Current'), h('th', 'Best'))), h('tbody', [5, 12, 100].map((n) => h('tr', h('th', `Average of ${n}`), h('td', all ? '' : fmt(current(T, n))), h('td', fmt(top(n))))))),
        h('section.section', { style: 'margin-top:28px' }, h('h2', { style: 'margin-bottom:10px' }, 'Progress'), T.length > 50 && seg([[50, 'Last 50'], [200, 'Last 200'], [0, 'All']], range, (v) => { range = v; draw(); }), chart),
        h('section.section', { style: 'margin-top:28px' }, h('div.head', { style: 'margin-bottom:10px' }, h('h2', 'Solves'), !all && h('button.link', { onclick: openSessions }, 'Sessions')), h('div.list', list.slice(-shown).reverse().map((s, i) => h('button.solve', { onclick: () => openSolve(s.id, draw) }, h('span.sub.num', String(list.length - i)), h('div', h('b', fmtSolve(s)), s.note ? h('div.sub', s.note) : null), h('span.sub', new Date(s.at).toLocaleDateString([], { month: 'short', day: 'numeric' }))))), list.length > shown && btn('Show more', () => { shown += 100; draw(); }, 'quiet'))]
        : [h('div.panel', h('h2', 'No solves yet'), h('p.soft', { style: 'margin:6px 0 14px' }, 'Time a solve and your averages and progress chart show up here.'), btn('Open the timer', () => document.dispatchEvent(new CustomEvent('tab', { detail: 'timer' })), 'main'), !all && data.sessions.length > 1 && btn('Change session', openSessions, 'quiet'))]));
    if (T.length) chart.append(solveChart(view, Math.max(280, chart.clientWidth)));
  };
  draw();
}
export const warmUp = () => fill();
