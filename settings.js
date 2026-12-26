import { h, btn, openScreen, screenHead, body, toggle, seg, ask, sheet, toast, wake } from './ui.js';
import { data, setting, exportData, readBackup, importData } from './store.js';
import { offline, check } from './offline.js';

const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export async function exportBackup() {
  const name = `last-layer-backup-${stamp()}.json`, file = new File([JSON.stringify(exportData())], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(file), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast('Backup saved to your downloads.');
}
export function importBackup(done) {
  const pick = h('input', { type: 'file', accept: '.json,application/json', style: 'position:fixed;left:-999px' });
  pick.addEventListener('change', async () => {
    const f = pick.files[0]; pick.remove(); if (!f) return;
    let b; try { b = readBackup(await f.text()); } catch (e) { toast(e.message, { ms: 8000 }); return; }
    const learned = b.cases.filter((c) => c.srs).length, run = async (replace) => { try { await importData(b, replace); toast('Backup imported.'); done?.(); } catch { toast('The import failed. Nothing was changed.', { ms: 8000 }); } };
    sheet((close) => [h('h2', 'Import this backup?'), h('p.soft', `It has ${b.solves.length} ${b.solves.length === 1 ? 'solve' : 'solves'} and ${learned} learned ${learned === 1 ? 'case' : 'cases'}${b.exported ? `, saved ${new Date(b.exported).toLocaleDateString()}` : ''}.`),
      btn('Add it to what is here', () => { close(); run(false); }, 'main'), btn('Replace everything here', () => { close(); ask('Replace everything?', 'All progress and solves on this phone are swapped for the backup. This cannot be undone.', 'Replace everything', () => run(true), { danger: true }); }, 'danger'), btn('Cancel', close, 'quiet')]);
  });
  document.body.append(pick); pick.click();
}
export function openSettings() {
  const scr = openScreen(), S = data.settings;
  const draw = () => scr.set(screenHead('Settings', () => scr.close(), null, 'back'), body(
    h('h3', { style: 'margin:6px 0 8px' }, 'Timer'),
    h('div.list', toggle('Inspection countdown', '15 seconds, with calls at 8 and 12. Late starts get +2, then DNF at 17.', S.inspection, (v) => setting('inspection', v)), toggle('Beep at 8 and 12 seconds', 'Your phone\u2019s silent switch may mute this.', S.sounds, (v) => setting('sounds', v))),
    h('p.soft.small', { style: 'margin:14px 0 6px' }, 'How long to hold before it turns green'), seg([[300, '0.3 s'], [550, '0.55 s'], [1000, '1 s']], S.holdMs, (v) => { setting('holdMs', v); draw(); }),
    h('h3', { style: 'margin:28px 0 8px' }, 'Learning'),
    h('p.soft.small', { style: 'margin:0 0 6px' }, 'New cases per day'), seg([[1, 'One'], [2, 'Two']], S.perSession, (v) => { setting('perSession', v); draw(); }),
    h('div.list', { style: 'margin-top:12px' }, toggle('Time each practice rep', 'Tracks your best and average for every case.', S.practiceTimer, (v) => setting('practiceTimer', v)), toggle('Random PLL behind OLL drills', 'Feels like a real solve. Turn it off to finish OLL drills with a solved cube.', S.randomPll, (v) => setting('randomPll', v)), toggle('Two-look OLL cases first', 'Moves the 9 shortcut cases to the front of your plan.', S.bridge, (v) => setting('bridge', v))),
    h('h3', { style: 'margin:28px 0 8px' }, 'Backup'),
    h('p.soft.small', { style: 'margin-bottom:10px' }, 'Your data lives only on this phone. Export a backup now and then, and before you delete the app or switch phones.'),
    h('div.row', btn('Export', exportBackup), btn('Import', () => importBackup(draw))),
    h('h3', { style: 'margin:28px 0 8px' }, 'This phone'),
    h('div.list', h('div.item', h('div.grow', 'Offline copy', h('div.sub', { ready: `Every file is saved. Version ${offline.version}.`, saving: 'Still saving. Keep the app open.', bad: 'Something is missing. Connect to the internet and open the app again.' }[offline.state])), h('button.link', { onclick: async () => { await check(); draw(); } }, 'Check')),
      h('div.item', h('div.grow', 'Protected storage', h('div.sub', offline.kept === null ? 'This browser did not answer.' : offline.kept ? 'On. The phone will not clear your data to save space.' : 'Not granted. Keep a backup.'))),
      h('div.item', h('div.grow', 'Keep the screen on', h('div.sub', { unsupported: 'This iOS version cannot do it. Set Auto-Lock to 5 minutes in iPhone Settings, Display & Brightness.', refused: 'The phone refused. Low Power Mode can cause this.', on: 'Working.', idle: 'Turns on during solves, lessons and drills.' }[wake.state]))))));
  draw();
}
