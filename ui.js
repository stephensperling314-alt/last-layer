// Small helpers for building the screen.
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'html') el.innerHTML = v; // only ever used with pictures this app draws
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  if (tag === 'button' && !el.type) el.type = 'button';
  return el;
}
// Like append and replaceChildren, but skips null and false instead of printing them.
export const put = (el, ...kids) => { el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false)); };
export const pic = (svg, cls = '') => h('div', { html: svg, class: cls });
export const $ = (s) => document.querySelector(s);

const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  learn: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="5.2" height="5.2" rx="1.3" opacity=".4"/><rect x="9.4" y="3" width="5.2" height="5.2" rx="1.3"/><rect x="15.8" y="3" width="5.2" height="5.2" rx="1.3" opacity=".4"/><rect x="3" y="9.4" width="5.2" height="5.2" rx="1.3"/><rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1.3"/><rect x="15.8" y="9.4" width="5.2" height="5.2" rx="1.3"/><rect x="3" y="15.8" width="5.2" height="5.2" rx="1.3"/><rect x="9.4" y="15.8" width="5.2" height="5.2" rx="1.3"/><rect x="15.8" y="15.8" width="5.2" height="5.2" rx="1.3" opacity=".4"/></svg>',
  practice: I('<path d="M4 11a8 8 0 0 1 14-4.5L20 9"/><path d="M20 4v5h-5"/><path d="M20 13a8 8 0 0 1-14 4.500L4 15"/><path d="M4 20v-5h5"/>'),
  timer: I('<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V9.500"/><path d="M9.500 2.500h5"/><path d="M18.500 6.500l1.300-1.300"/>'),
  stats: I('<path d="M3 20h18"/><path d="M4 15l5-5 4 3 7-8"/>'),
  gear: I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  back: I('<path d="M15 5l-7 7 7 7"/>'), close: I('<path d="M6 6l12 12M18 6L6 18"/>'), chev: I('<path d="M9 5l7 7-7 7"/>'), down: I('<path d="M6 9l6 6 6-6"/>'),
};
export const iconBtn = (name, label, onclick) => h('button.icon', { html: ICON[name], 'aria-label': label, onclick });
export const btn = (text, onclick, cls = '', props = {}) => h('button.btn', { onclick, class: cls, ...props }, text);

// ---------- screens ----------
const stack = [];
export const screenOpen = () => stack.length > 0;
export function openScreen(onClose) {
  const el = h('section.screen', { role: 'dialog', 'aria-modal': 'true' });
  const under = stack.length ? stack[stack.length - 1].el : $('#app');
  under.inert = true;
  const me = { el, close() {
    const i = stack.indexOf(me); if (i < 0) return;
    stack.splice(i, 1); el.remove(); under.inert = false; onClose?.();
    if (!stack.length) document.dispatchEvent(new Event('home'));
  }, set(...kids) { el.replaceChildren(...kids.flat(9).filter(Boolean)); const b = el.querySelector('.screen-body'); if (b) b.scrollTop = 0; } };
  stack.push(me); $('#screens').append(el);
  return me;
}
export const screenHead = (title, onclick, right, icon = 'close') => h('header.screen-head', iconBtn(icon, icon === 'back' ? 'Back' : 'Close', onclick), h('h2', title), right || null);
export const body = (...kids) => h('div.screen-body', kids);
export const dock = (cls, ...kids) => h('div.dock', { class: cls }, kids);

// ---------- sheets ----------
export function sheet(build, { onClose } = {}) {
  const box = h('div.sheet', { role: 'dialog', 'aria-modal': 'true' });
  const close = () => { shade.remove(); onClose?.(); };
  const shade = h('div.shade', { onclick: (e) => { if (e.target === shade) close(); } }, box);
  const draw = () => box.replaceChildren(...[build(close, draw)].flat(9).filter(Boolean));
  draw(); $('#sheets').append(shade);
  return { close, draw };
}
export const ask = (title, text, yes, onYes, { danger, no = 'Cancel' } = {}) => sheet((close) => [
  h('h2', title), text && h('p.soft', text), btn(yes, () => { close(); onYes(); }, danger ? 'danger' : 'main'), btn(no, close, 'quiet')]);

export function toast(text, { action, onAction, ms = 4500 } = {}) {
  const el = h('div.toast', h('span', text), action && h('button', { onclick: () => { el.remove(); onAction(); } }, action));
  if (!action) el.style.paddingRight = '16px';
  const box = $('#toasts'); box.classList.toggle('high', stack.length > 0 || !!$('.shade')); // never cover the main button
  while (box.children.length > 1) box.firstChild.remove();
  box.append(el); setTimeout(() => el.remove(), ms);
  return el;
}
export const toggle = (label, sub, on, onchange) => {
  const el = h('button.item', { role: 'switch', 'aria-checked': String(!!on), onclick: () => { const v = el.getAttribute('aria-checked') !== 'true'; el.setAttribute('aria-checked', String(v)); onchange(v); } }, h('div.grow', label, sub && h('div.sub', sub)), h('span.switch'));
  return el;
};
export const seg = (options, value, onpick) => h('div.seg', { role: 'group' }, options.map(([v, label]) => h('button', { 'aria-pressed': String(v === value), onclick: () => onpick(v) }, label)));

// ---------- keep the screen on ----------
let lock = null, want = false;
export const wake = { state: 'wakeLock' in navigator ? 'idle' : 'unsupported' };
async function grab() {
  if (!want || lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { const l = await navigator.wakeLock.request('screen'); if (!want) { l.release(); return; } lock = l; wake.state = 'on'; l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch { wake.state = 'refused'; }
}
document.addEventListener('visibilitychange', grab);
export function keepAwake(on) { want = on; if (on) grab(); else { lock?.release().catch(() => {}); lock = null; } }

// ---------- sound ----------
let audio = null;
export function readySound() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch { audio = null; } }
export function beep(times = 1) {
  if (!audio) return;
  for (let i = 0; i < times; i++) {
    const t = audio.currentTime + i * 0.22, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.18);
  }
}
