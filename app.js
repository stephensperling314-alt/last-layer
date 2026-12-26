import { $, h, ICON, toast, screenOpen } from './ui.js';
import { load, onSaveError } from './store.js';
import { startOffline } from './offline.js';
import { learnView } from './learn.js';
import { practiceView } from './practice.js';
import { timerView, statsView, warmUp } from './timer.js';

const TABS = [['learn', 'Learn', learnView], ['practice', 'Practice', practiceView], ['timer', 'Timer', timerView], ['stats', 'Stats', statsView]];
let tab = 'learn', leave = null; const scrolls = {};
function show(name = tab) {
  const v = $('#view'); scrolls[tab] = v.scrollTop; const same = name === tab;
  leave?.(); leave = null; tab = name; v.replaceChildren();
  leave = TABS.find((t) => t[0] === tab)[2](v) || null;
  v.scrollTop = same ? scrolls[tab] || 0 : 0;
  for (const b of $('#tabs').children) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
}
$('#tabs').append(...TABS.map(([id, name]) => h('button', { 'data-tab': id, onclick: () => show(id) }, h('span', { html: ICON[id] }), name)));
document.addEventListener('home', () => { if (!screenOpen()) show(); });
document.addEventListener('tab', (e) => show(e.detail));
// iOS ignores the no-zoom setting, so stop pinches and long-press menus here.
for (const e of ['gesturestart', 'gesturechange', 'contextmenu']) document.addEventListener(e, (x) => { if (!x.target.closest?.('input, textarea')) x.preventDefault(); }, { passive: false });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !screenOpen() && (tab === 'learn' || tab === 'practice')) show(); });
onSaveError(() => toast('That could not be saved. Your phone may be out of space.', { ms: 8000 }));

startOffline();
load().then(() => { show(); warmUp(); }, (e) => {
  $('#view').replaceChildren(h('div', { style: 'padding-top:20vh' }, h('h2', 'Your data did not open'), h('p.soft', { style: 'margin:8px 0 16px' }, 'Close the app fully and open it again. If you are in Private Browsing, switch to a normal tab.'), h('p.soft.small', String(e?.message || e))));
});
