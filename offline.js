// Saves the app on the phone and says honestly whether that worked.
import { h, toast, screenOpen } from './ui.js';
export const standalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const isPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const chips = new Set(); let reg = null, canReload = false;
export const offline = { state: 'saving', version: '', kept: null,
  chip() { const el = h('span.offline', { role: 'status' }); chips.add(el); paint(el); return el; } };
const WORDS = { saving: 'Saving for offline\u2026', ready: 'Ready for offline', bad: 'Not saved for offline' };
function paint(el) { el.className = 'offline ' + (offline.state === 'ready' ? 'ready' : offline.state === 'bad' ? 'bad' : ''); el.replaceChildren(h('i'), WORDS[offline.state]); }
function set(state) { offline.state = state; for (const c of chips) c.isConnected ? paint(c) : chips.delete(c); }
const talk = (worker, msg) => new Promise((ok, no) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => ok(e.data); setTimeout(() => no(new Error('no answer')), 8000); worker.postMessage(msg, [ch.port2]); });

// Ready only means ready: ask the service worker to look for every single file.
export async function check() {
  try {
    const r = await navigator.serviceWorker.ready, a = await talk(r.active, 'check');
    offline.version = a.version; set(a.missing.length ? 'bad' : 'ready'); return a;
  } catch { set('bad'); return null; }
}
const offer = () => { if (!reg?.waiting) return; toast('An update is ready.', { action: 'Update', ms: 20000, onAction: () => { canReload = true; reg.waiting?.postMessage('switch'); } }); };
export async function startOffline() {
  navigator.storage?.persist?.().then((ok) => { offline.kept = ok; }, () => {});
  if (!('serviceWorker' in navigator)) { set('bad'); return; }
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (canReload) location.reload(); });
  try {
    reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (reg.waiting && navigator.serviceWorker.controller) offer();
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) offer();
      if (w.state === 'redundant' && offline.state === 'saving') set('bad');
    }); });
  } catch { if (!navigator.serviceWorker.controller) { set('bad'); return; } }
  check();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine) reg?.update().catch(() => {}); });
}
export function installHint() {
  if (standalone() || !isPhone()) return null;
  return h('div.panel', { style: 'margin-bottom:12px' }, h('h3', 'Put this on your home screen first'), h('p.soft.small', { style: 'margin-top:4px' }, 'Tap the share button (it may be behind the three dots), then Add to Home Screen. Open it from the new icon and wait for \u201cReady for offline\u201d. Do this before you start: the home screen app keeps its own data, separate from Safari.'));
}
