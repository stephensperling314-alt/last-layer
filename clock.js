// The hold-and-release timer, used on the Timer tab and in Practice.
import { h, btn, beep, readySound, keepAwake } from './ui.js';
import { fmt, inspectionPenalty } from './stats.js';

export function attachClock(pad, { hold = () => 300, inspection = () => false, sounds = () => false, enabled = () => true, onDone, onStart }) {
  let mode = 'idle', timer = 0, t0 = 0, wall0 = 0, slept = false, insp0 = 0, insp = null, called = 0, raf = 0, screen = null, tapTo = null;
  const down = new Set();
  const time = h('div.t-time'), msg = h('div.msg');
  const cancel = btn('Cancel', () => { if (mode !== 'running') quit(); }, 'cancel');

  const show = (cls, text, note = '') => {
    if (!screen) { screen = h('div.run', { role: 'timer' }, time, msg, cancel); document.body.append(screen); keepAwake(true); }
    screen.className = 'run ' + cls; time.textContent = text; msg.textContent = note;
    time.classList.toggle('long', text.length > 5); cancel.hidden = !(insp0 && mode !== 'running' && mode !== 'done');
  };
  const quit = () => { clearTimeout(timer); cancelAnimationFrame(raf); screen?.remove(); screen = null; mode = 'idle'; insp0 = 0; insp = null; called = 0; tapTo = null; keepAwake(false); };
  const elapsed = () => { const p = performance.now() - t0; return slept ? Math.max(p, Date.now() - wall0) : p; };

  const tick = () => {
    if (mode === 'running') { time.textContent = fmt(Math.floor(elapsed() / 100) * 10, 1); time.classList.toggle('long', time.textContent.length > 5); }
    else if (insp0) {
      const ms = performance.now() - insp0;
      for (const [at, n] of [[8000, 1], [12000, 2]]) if (ms >= at && called < n) { called = n; if (sounds()) beep(n); }
      const p = inspectionPenalty(ms), left = Math.ceil((15000 - ms) / 1000);
      show(mode === 'inspecting' ? '' : mode === 'ready' ? 'ready' : 'hold', p === 0 ? String(left) : p === 2 ? '+2' : 'DNF', p ? '' : ms >= 12000 ? '12 seconds!' : ms >= 8000 ? '8 seconds!' : 'Hold, then let go to start');
    } else return;
    raf = requestAnimationFrame(tick);
  };
  const press = () => {
    mode = 'holding'; if (!insp0) show('hold', fmt(0)); clearTimeout(timer);
    timer = setTimeout(() => { mode = 'ready'; if (!insp0) show('ready', fmt(0)); }, hold());
  };
  const go = () => {
    const now = performance.now(); insp = insp0 ? inspectionPenalty(now - insp0) : null; insp0 = 0;
    mode = 'running'; t0 = now; wall0 = Date.now(); slept = false; cancelAnimationFrame(raf); show('', fmt(0, 1)); onStart?.(); raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    const ms = elapsed(); mode = 'done'; cancelAnimationFrame(raf);
    const cs = Math.floor(ms / 10), out = { cs, insp }; show('', fmt(cs)); tapTo = out;
  };
  const finish = () => { const out = tapTo; tapTo = null; setTimeout(() => { quit(); onDone(out); }, 120); };

  const onDown = (e) => {
    if (e.button) return;
    const inPad = pad.contains(e.target), inRun = screen?.contains(e.target);
    if (!inPad && !inRun) return;
    if (e.target.closest?.('button, a, input, textarea') && !(mode === 'running')) return;
    if (mode === 'idle' && !enabled()) return;
    down.add(e.pointerId ?? 'key');
    if (mode === 'running') { stop(); return; }
    if (down.size > 1) return;
    if (mode === 'idle') { if (inspection()) { mode = 'arming'; readySound(); } else press(); } else if (mode === 'inspecting') press();
  };
  const onUp = (e) => {
    if (!down.delete(e.pointerId ?? 'key') || down.size) return;
    clearTimeout(timer);
    if (mode === 'done' && tapTo) finish();
    else if (mode === 'arming') { mode = 'inspecting'; insp0 = performance.now(); called = 0; raf = requestAnimationFrame(tick); }
    else if (mode === 'ready') go();
    else if (mode === 'holding') { if (insp0) mode = 'inspecting'; else quit(); }
  };
  const onCancel = (e) => { if (!down.delete(e.pointerId)) return; clearTimeout(timer); if (mode === 'done' && tapTo) finish(); else if (mode === 'holding' || mode === 'ready') { if (insp0) mode = 'inspecting'; else quit(); } else if (mode === 'arming') mode = 'idle'; };
  const block = (e) => { if ((screen || pad.contains(e.target)) && !e.target.closest?.('button, a, input, textarea') && e.cancelable) e.preventDefault(); };
  const key = (fn) => (e) => { if (e.code !== 'Space' || e.repeat || !pad.isConnected || /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) { if (e.repeat && mode !== 'idle') e.preventDefault(); return; } e.preventDefault(); fn({ target: screen || pad }); };
  const kd = key(onDown), ku = key(onUp);
  const vis = () => { if (mode === 'running') slept = true; else if (mode === 'holding' || mode === 'ready' || mode === 'arming') { down.clear(); clearTimeout(timer); if (insp0) mode = 'inspecting'; else quit(); } };
  const L = [['pointerdown', onDown], ['pointerup', onUp], ['pointercancel', onCancel], ['keydown', kd], ['keyup', ku]];
  for (const [n, f] of L) window.addEventListener(n, f, true);
  document.addEventListener('touchstart', block, { passive: false }); document.addEventListener('touchmove', block, { passive: false }); document.addEventListener('visibilitychange', vis);
  return { busy: () => mode !== 'idle', destroy() { for (const [n, f] of L) window.removeEventListener(n, f, true); document.removeEventListener('touchstart', block); document.removeEventListener('touchmove', block); document.removeEventListener('visibilitychange', vis); if (screen) quit(); } };
}
