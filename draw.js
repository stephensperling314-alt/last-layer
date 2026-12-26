// Pictures of the cube, always drawn from a simulator position.
import { geo, SIDES, LL_CORNERS, LL_EDGES, Upow, compose } from './cube.js';

// Sticker colors by home face: U R F D L B
export const YELLOW_TOP = ['#FFD83B', '#FF8A1F', '#1FAE5B', '#F6F3EE', '#E0332E', '#2F6BE4'];
export const WHITE_TOP = ['#F6F3EE', '#E0332E', '#1FAE5B', '#FFD83B', '#FF8A1F', '#2F6BE4'];
export const COLOR_NAMES = ['yellow', 'orange', 'green', 'white', 'red', 'blue'];
const OFF = '#4A4160', BODY = '#0C0911';

const TOP = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const at = (i) => [20 + (i % 3) * 20, 20 + ((i / 3) | 0) * 20];
const mid = (i) => { const [x, y] = at(i); return [x + 10, y + 10]; };

// Straight-down view of the top layer. Front is at the bottom.
export function topView(state, mode, { arrows = mode === 'PLL', label = '' } = {}) {
  const col = (i) => {
    const f = (state[i] / 9) | 0;
    if (mode === 'PLL') return YELLOW_TOP[f];
    if (mode === 'EDGES' && ![1, 3, 4, 5, 7, 46, 37, 19, 10].includes(i)) return '#2C2540';
    return f === 0 ? YELLOW_TOP[0] : OFF;
  };
  let s = `<rect x="16" y="16" width="68" height="68" rx="7" fill="${BODY}"/>`;
  for (const i of TOP) { const [x, y] = at(i); s += `<rect x="${x + 0.9}" y="${y + 0.9}" width="18.2" height="18.2" rx="3.4" fill="${col(i)}"/>`; }
  const strip = (i, x, y, w, h) => { const c = col(i); if (mode === 'PLL' || c === YELLOW_TOP[0]) s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.4" fill="${c}"/>`; };
  SIDES.back.forEach((i, k) => strip(i, 21.5 + k * 20, 6.5, 17, 7));
  SIDES.front.forEach((i, k) => strip(i, 21.5 + k * 20, 86.5, 17, 7));
  SIDES.left.forEach((i, k) => strip(i, 6.5, 21.5 + k * 20, 7, 17));
  SIDES.right.forEach((i, k) => strip(i, 86.5, 21.5 + k * 20, 7, 17));
  if (arrows) {
    // Ignore a leftover turn of the top layer: draw the version where the fewest pieces move.
    const paths = Upow.map((u) => {
      const t = compose(u, state), go = [];
      for (const list of [LL_CORNERS, LL_EDGES]) list.forEach((pos, i) => {
        const home = list.findIndex((p) => p.includes(t[pos[0]]));
        if (home !== i) go.push([list[i][0], list[home][0]]);
      });
      return go;
    });
    const go = paths.reduce((a, b) => (b.length < a.length ? b : a));
    for (const [a, b] of go) {
      const swap = go.some(([c, d]) => c === b && d === a);
      if (swap && a > b) continue;
      const [x1, y1] = mid(a), [x2, y2] = mid(b), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const s0 = swap ? 4 : 2.5, e0 = 4;
      const p = [x1 + ux * s0, y1 + uy * s0], q = [x2 - ux * e0, y2 - uy * e0];
      const head = (x, y, dx, dy) => `<path d="M${x} ${y}L${x - dx * 6 + dy * 3.4} ${y - dy * 6 - dx * 3.4}L${x - dx * 6 - dy * 3.4} ${y - dy * 6 + dx * 3.4}Z" fill="#2A1E3F"/>`;
      s += `<path d="M${p}L${q}" stroke="#2A1E3F" stroke-width="2.4" stroke-linecap="round"/>` + head(q[0] + ux * 1.6, q[1] + uy * 1.6, ux, uy) + (swap ? head(p[0] - ux * 1.6, p[1] - uy * 1.6, -ux, -uy) : '');
    }
  }
  return `<svg class="top" viewBox="4 4 92 92" role="img" aria-label="${label || 'Top layer seen from above'}">${s}</svg>`;
}

// The cube as you hold it: top, front and right side.
const YAW = -0.56, PITCH = 0.56;
const spin = ([x, y, z]) => {
  const a = x * Math.cos(YAW) + z * Math.sin(YAW), b = -x * Math.sin(YAW) + z * Math.cos(YAW);
  return [a, -(y * Math.cos(PITCH) - b * Math.sin(PITCH))];
};
export function cube3d(state, { scheme = YELLOW_TOP, label = 'The cube as you hold it' } = {}) {
  let s = '';
  const poly = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => p.map((k) => k.toFixed(2)).join()).join(' ')}" fill="${fill}" ${extra}/>`;
  const E = 1.5;
  for (const f of [[[-E, E, -E], [E, E, -E], [E, E, E], [-E, E, E]], [[-E, E, E], [E, E, E], [E, -E, E], [-E, -E, E]], [[E, E, E], [E, E, -E], [E, -E, -E], [E, -E, E]]]) s += poly(f.map(spin), BODY, `stroke="${BODY}" stroke-width=".22" stroke-linejoin="round"`);
  for (let i = 0; i < 27; i++) {
    const { p, n } = geo[i], h = 0.38, axes = n[0] ? [1, 2] : n[1] ? [0, 2] : [0, 1];
    const c = p.map((v, k) => v + n[k] * 0.5);
    const pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => { const q = c.slice(); q[axes[0]] += a; q[axes[1]] += b; return spin(q); });
    const fill = state[i] === 255 ? '#3A324C' : scheme[(state[i] / 9) | 0];
    s += poly(pts, fill, `stroke="${fill}" stroke-width=".11" stroke-linejoin="round"`);
  }
  return `<svg class="cube" viewBox="-2.32 -2.62 4.64 5.14" role="img" aria-label="${label}">${s}</svg>`;
}
