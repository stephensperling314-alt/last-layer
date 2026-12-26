// Everything you do is kept in IndexedDB on this phone. App updates never touch it.
import { newSrs, rate, dayNum } from './srs.js';
const DB = 'last-layer', VERSION = 1;
export const FORMAT = 'last-layer-backup';
export const DEFAULTS = { inspection: false, sounds: true, holdMs: 300, practiceTimer: true, randomPll: true, perSession: 2, bridge: false, session: 'main', drillGroup: 'p-edges', drillCase: 'Ua', recogSet: 'PLL' };

let db = null;
export const data = { settings: { ...DEFAULTS }, cases: {}, solves: [], sessions: [], queue: [], days: {} };
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => { // only ever adds stores
      const d = r.result, have = d.objectStoreNames;
      if (!have.contains('kv')) d.createObjectStore('kv');
      if (!have.contains('cases')) d.createObjectStore('cases', { keyPath: 'id' });
      if (!have.contains('solves')) d.createObjectStore('solves', { keyPath: 'id' });
      if (!have.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => no(r.error);
  });
}
let onError = () => {};
export const onSaveError = (fn) => { onError = fn; };
async function tx(stores, fn) {
  for (let again = 0; ; again++) {
    try {
      if (!db) db = await open();
      const t = db.transaction(stores, 'readwrite');
      const done = new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
      fn(t);
      return await done;
    } catch (e) { // iOS can drop the connection while the app is in the background
      db = null;
      if (again) { onError(e); throw e; }
    }
  }
}
export async function load() {
  db = await open();
  const t = db.transaction(['kv', 'cases', 'solves', 'sessions']);
  const [settings, queue, days, cases, solves, sessions] = await Promise.all([
    req(t.objectStore('kv').get('settings')), req(t.objectStore('kv').get('queue')), req(t.objectStore('kv').get('days')),
    req(t.objectStore('cases').getAll()), req(t.objectStore('solves').getAll()), req(t.objectStore('sessions').getAll())]);
  data.settings = { ...DEFAULTS, ...settings }; data.queue = queue || []; data.days = days || {};
  data.cases = Object.fromEntries(cases.map((c) => [c.id, c]));
  data.solves = solves.sort((a, b) => a.at - b.at); data.sessions = sessions.sort((a, b) => a.at - b.at);
  if (!data.sessions.length) await saveSession({ id: 'main', name: 'Main', at: Date.now() });
  if (!data.sessions.some((s) => s.id === data.settings.session)) setting('session', data.sessions[0].id);
}
const copy = (o) => JSON.parse(JSON.stringify(o));
export function setting(k, v) { data.settings[k] = v; return tx(['kv'], (t) => t.objectStore('kv').put(copy(data.settings), 'settings')).catch(() => {}); }
export const saveQueue = () => tx(['kv'], (t) => t.objectStore('kv').put(copy(data.queue), 'queue')).catch(() => {});
export const prog = (id) => data.cases[id] || { id };
export function saveCase(id, patch) {
  const p = data.cases[id] = { ...prog(id), ...patch, at: Date.now() };
  return tx(['cases'], (t) => t.objectStore('cases').put(copy(p))).catch(() => {});
}
export function saveSession(s) {
  const i = data.sessions.findIndex((x) => x.id === s.id);
  if (i < 0) data.sessions.push(s); else data.sessions[i] = s;
  return tx(['sessions'], (t) => t.objectStore('sessions').put(copy(s))).catch(() => {});
}
export function saveSolve(s) {
  const i = data.solves.findIndex((x) => x.id === s.id);
  if (i < 0) { data.solves.push(s); data.solves.sort((a, b) => a.at - b.at); } else data.solves[i] = s;
  return tx(['solves'], (t) => t.objectStore('solves').put(copy(s))).catch(() => {});
}
export function deleteSolve(id) {
  data.solves = data.solves.filter((s) => s.id !== id);
  return tx(['solves'], (t) => t.objectStore('solves').delete(id)).catch(() => {});
}
export function deleteSession(id) { // returns what is needed to undo it
  const session = data.sessions.find((s) => s.id === id), solves = data.solves.filter((s) => s.session === id);
  data.sessions = data.sessions.filter((s) => s.id !== id); data.solves = data.solves.filter((s) => s.session !== id);
  tx(['sessions', 'solves'], (t) => { t.objectStore('sessions').delete(id); for (const s of solves) t.objectStore('solves').delete(s.id); }).catch(() => {});
  return { session, solves };
}
export function restoreSession({ session, solves }) {
  data.sessions.push(session); data.sessions.sort((a, b) => a.at - b.at);
  data.solves.push(...solves); data.solves.sort((a, b) => a.at - b.at);
  return tx(['sessions', 'solves'], (t) => { t.objectStore('sessions').put(copy(session)); for (const s of solves) t.objectStore('solves').put(copy(s)); }).catch(() => {});
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---- learning ----
function bump(kind) {
  const d = dayNum(), k = data.days[d] || {};
  data.days[d] = { ...k, [kind]: (k[kind] || 0) + 1 };
  tx(['kv'], (t) => t.objectStore('kv').put(copy(data.days), 'days')).catch(() => {});
}
export const today = (kind) => data.days[dayNum()]?.[kind] || 0;
export function graduate(id) { if (!prog(id).srs) { bump('learned'); return saveCase(id, { srs: newSrs(dayNum()), lesson: null, learnedAt: Date.now() }); } return saveCase(id, { lesson: null }); }
export function recordRep(id, rating, cs) {
  const p = prog(id), patch = { hist: [...(p.hist || []), rating].slice(-30), total: (p.total || 0) + 1 };
  if (cs) patch.times = [...(p.times || []), { cs, at: Date.now() }].slice(-200), patch.bestCs = Math.min(p.bestCs || Infinity, cs);
  if (p.srs) patch.srs = rate(p.srs, rating);
  bump('reps');
  return saveCase(id, patch);
}
export function recordRecog(id, right, ms) {
  const r = prog(id).recog || { seen: 0, right: 0, ms: 0 };
  return saveCase(id, { recog: { seen: r.seen + 1, right: r.right + (right ? 1 : 0), ms: right ? Math.round(r.right ? r.ms * 0.8 + ms * 0.2 : ms) : r.ms } });
}

// ---- backup ----
export const exportData = () => ({ format: FORMAT, version: 1, exported: new Date().toISOString(), settings: data.settings, cases: Object.values(data.cases), sessions: data.sessions, solves: data.solves, days: data.days });
export function readBackup(text) {
  let b; try { b = JSON.parse(text); } catch { throw new Error('That file is not a backup. Pick the .json file this app exported.'); }
  if (b?.format !== FORMAT || !Array.isArray(b.cases) || !Array.isArray(b.solves) || !Array.isArray(b.sessions)) throw new Error('That file is not a Last Layer backup.');
  if (b.version > 1) throw new Error('That backup is from a newer version of the app. Update the app first.');
  const okSolve = (s) => s && typeof s.id === 'string' && Number.isFinite(s.cs) && Number.isFinite(s.at) && typeof s.session === 'string';
  b.solves = b.solves.filter(okSolve); b.cases = b.cases.filter((c) => c && typeof c.id === 'string'); b.sessions = b.sessions.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string');
  return b;
}
// merge: keep both; for each case the most recently practiced copy wins. replace: the file wins.
export async function importData(b, replace) {
  const cases = replace ? {} : { ...data.cases };
  for (const c of b.cases) if (!cases[c.id] || (c.at || 0) > (cases[c.id].at || 0)) cases[c.id] = c;
  const mix = (a, c) => { const m = new Map((replace ? [] : a).map((x) => [x.id, x])); for (const x of c) if (!m.has(x.id)) m.set(x.id, x); return [...m.values()].sort((x, y) => x.at - y.at); };
  const solves = mix(data.solves, b.solves), sessions = mix(data.sessions, b.sessions);
  for (const s of solves) if (!sessions.some((x) => x.id === s.session)) sessions.push({ id: s.session, name: 'Imported', at: s.at });
  if (!sessions.length) sessions.push({ id: 'main', name: 'Main', at: Date.now() });
  const settings = replace ? { ...DEFAULTS, ...b.settings } : data.settings;
  const days = replace ? b.days || {} : { ...(b.days || {}), ...data.days };
  if (!sessions.some((s) => s.id === settings.session)) settings.session = sessions[0].id;
  await tx(['kv', 'cases', 'solves', 'sessions'], (t) => { // all or nothing
    for (const n of ['cases', 'solves', 'sessions']) t.objectStore(n).clear();
    for (const c of Object.values(cases)) t.objectStore('cases').put(copy(c));
    for (const s of solves) t.objectStore('solves').put(copy(s));
    for (const s of sessions) t.objectStore('sessions').put(copy(s));
    t.objectStore('kv').put(copy(settings), 'settings'); t.objectStore('kv').put(copy(days), 'days');
  });
  Object.assign(data, { cases, solves, sessions, settings: { ...DEFAULTS, ...settings }, days });
}
