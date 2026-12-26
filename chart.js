// Progress chart: every solve as a dot, with average-of-5 and average-of-12 lines.
import { h } from './ui.js';
import { fmt, DNF, rolling } from './stats.js';
const C5 = '#9887ef', C12 = '#e76624', DOT = '#7d7192';
export function solveChart(times, width) {
  const a5 = rolling(times, 5), a12 = rolling(times, 12), n = times.length;
  const vals = [...times, ...a5, ...a12].filter((v) => v !== null && v !== DNF);
  const box = h('div.chart'); if (vals.length < 2) return h('p.soft', 'The chart starts after two finished solves.');
  const W = width, H = 210, L = 44, R = 8, T = 10, B = 24;
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = Math.max(50, (hi - lo) * 0.08); lo = Math.max(0, lo - pad); hi += pad;
  const nice = [50, 100, 200, 500, 1000, 2000, 3000, 6000, 12000, 30000, 60000].find((s) => (hi - lo) / s <= 4.5) || 120000;
  const X = (i) => L + (n === 1 ? 0.5 : i / (n - 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let s = '';
  for (let v = Math.ceil(lo / nice) * nice; v <= hi; v += nice) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#352b47" stroke-width="1"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, nice < 100 ? 1 : 0)}</text>`;
  s += `<text x="${L}" y="${H - 5}">1</text><text x="${W - R}" y="${H - 5}" text-anchor="end">solve ${n}</text>`;
  const r = n > 300 ? 1.6 : n > 80 ? 2.2 : 3.2;
  times.forEach((v, i) => { if (v !== DNF) s += `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${r}" fill="${DOT}"/>`; });
  const line = (list, color) => { let d = '', pen = false; list.forEach((v, i) => { if (v === null || v === DNF) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; }); return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`; };
  s += line(a5, C5) + line(a12, C12) + `<line class="cross" y1="${T}" y2="${H - B}" stroke="#b8adcb" stroke-width="1" visibility="hidden"/>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Solve times in order, with rolling averages">${s}</svg>`;
  const tip = h('div.tip', { hidden: true }), cross = box.querySelector('.cross'); box.append(tip);
  const move = (e) => {
    const b = box.getBoundingClientRect(), k = W / b.width, i = Math.max(0, Math.min(n - 1, Math.round((((e.clientX - b.left) * k - L) / (W - L - R)) * (n - 1))));
    cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.replaceChildren(h('div', `Solve ${i + 1}: `, h('b', fmt(times[i]))), a5[i] !== null ? h('div', 'ao5: ', h('b', fmt(a5[i]))) : '', a12[i] !== null ? h('div', 'ao12: ', h('b', fmt(a12[i]))) : '');
    const x = X(i) / k, w = tip.offsetWidth; tip.style.left = `${x + 12 + w > b.width ? Math.max(0, x - w - 12) : x + 12}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  box.addEventListener('pointerdown', move); box.addEventListener('pointermove', move); box.addEventListener('pointerleave', hide); box.addEventListener('pointercancel', hide);
  return h('div', h('div.key', h('span', h('i.dot', { style: `background:${DOT}` }), 'single'), h('span', h('i', { style: `background:${C5}` }), 'average of 5'), h('span', h('i', { style: `background:${C12}` }), 'average of 12')), box);
}
