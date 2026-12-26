// Talks to the scramble worker and keeps a few scrambles ready.
import { data, saveQueue } from './store.js';
let worker = null, seq = 0; const waiting = new Map();
function start() {
  worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w.no(new Error(m.error)) : w.ok(m.out); };
  worker.onerror = (e) => { e.preventDefault?.(); for (const w of waiting.values()) w.no(new Error('The scrambler stopped.')); waiting.clear(); worker = null; };
}
export function ask(type, extra = {}) {
  if (!worker) start();
  return new Promise((ok, no) => { const id = ++seq; waiting.set(id, { ok, no }); worker.postMessage({ id, type, ...extra }); });
}
const READY = 5; let filling = false; const wanters = [];
export async function fill() {
  if (filling) return; filling = true;
  try { while (data.queue.length < READY || wanters.length) { const s = await ask('official'); if (wanters.length) wanters.shift()(s); else { data.queue.push(s); saveQueue(); } } } catch { setTimeout(fill, 1500); } finally { filling = false; }
}
export function nextScramble() {
  const s = data.queue.shift();
  if (s) { saveQueue(); fill(); return Promise.resolve(s); }
  return new Promise((ok) => { wanters.push(ok); fill(); });
}
export const caseScramble = (state, algs) => ask('case', { state, algs });
export const solveCube = (state) => ask('solve', { state });
