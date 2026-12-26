// Times are whole hundredths of a second. DNF is Infinity.
export const DNF = Infinity;

// WCA 9f1 and 9f2: cut to hundredths, or to whole seconds from 10 minutes up.
export const official = (cs) => (cs >= 60000 ? Math.floor(cs / 100) * 100 : Math.floor(cs));
const roundAvg = (x) => (x > 60000 ? Math.floor(x / 100 + 0.5) * 100 : Math.floor(x + 0.5));

export function result(s) {
  if (s.dnf || s.insp === 'dnf') return DNF;
  return official(s.cs + (s.plus2 ? 200 : 0) + (s.insp === 2 ? 200 : 0));
}

// Average of n: drop the best and worst 5% (at least one each), DNF counts as worst.
// Average of 5 is exactly WCA 9f8 and 9f9. 12 and 100 follow the usual timer convention.
export function average(times) {
  const n = times.length;
  if (n < 3) return null;
  const cut = Math.ceil(n * 0.05);
  const t = times.slice().sort((a, b) => a - b);
  if (t[n - cut - 1] === DNF) return DNF;
  let sum = 0;
  for (let i = cut; i < n - cut; i++) sum += t[i];
  return roundAvg(sum / (n - 2 * cut));
}
export const averageAt = (times, end, n) => (end + 1 < n ? null : average(times.slice(end + 1 - n, end + 1)));
export const current = (times, n) => averageAt(times, times.length - 1, n);
export function rolling(times, n) { return times.map((_, i) => averageAt(times, i, n)); }
export function best(list) { let b = null; for (const x of list) if (x !== null && (b === null || x < b)) b = x; return b; }

// Plain mean and spread of the finished solves. DNFs are left out and counted separately.
export function summary(times) {
  const ok = times.filter((t) => t !== DNF), n = ok.length;
  if (!n) return { count: times.length, done: 0, dnf: times.length, best: times.length ? DNF : null, mean: null, sd: null };
  const exact = ok.reduce((a, b) => a + b, 0) / n;
  return { count: times.length, done: n, dnf: times.length - n, best: Math.min(...ok), mean: roundAvg(exact), sd: Math.sqrt(ok.reduce((a, b) => a + (b - exact) ** 2, 0) / n) };
}

export function fmt(cs, digits = 2) {
  if (cs === null || cs === undefined) return '\u2013';
  if (cs === DNF) return 'DNF';
  const whole = cs >= 60000;
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100), c = Math.floor(cs % 100);
  const tail = whole || !digits ? '' : '.' + String(c).padStart(2, '0').slice(0, digits);
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (m) return `${m}:${String(s).padStart(2, '0')}${tail}`;
  return `${s}${tail}`;
}
// "17.65 + 2 = 19.65" style, as WCA A7b4 writes it.
export function fmtSolve(s) {
  const r = result(s), extra = (s.plus2 ? 2 : 0) + (s.insp === 2 ? 2 : 0);
  if (r === DNF) return `DNF (${fmt(s.cs)})`;
  return extra ? `${fmt(s.cs)} + ${extra} = ${fmt(r)}` : fmt(r);
}

// WCA A3b3, A3b4, A4d1, A4d2: calls at 8 and 12 seconds, +2 from 15.00, DNF from 17.00.
export const inspectionPenalty = (ms) => (ms < 15000 ? 0 : ms < 17000 ? 2 : 'dnf');
