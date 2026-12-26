// Spaced repetition. Days roll over at 4 in the morning.
export const DAY = 86400000;
export function dayNum(t = Date.now()) {
  const off = new Date(t).getTimezoneOffset() * 60000;
  return Math.floor((t - off - 4 * 3600000) / DAY);
}
export const RATINGS = ['again', 'hard', 'good', 'easy'];
const MASTERED = 21; // days between reviews
const CAP = 120;

export const newSrs = (today) => ({ due: today + 1, interval: 1, ease: 2.5, reps: 0, lapses: 0, last: today, relearn: 0 });

// Returns the schedule after a rating. Does not change its input.
export function rate(srs, rating, today = dayNum()) {
  const s = { ...srs };
  if (today < s.due && !s.relearn) { // extra practice before it is due
    if (rating === 'again') { s.lapses++; s.ease = Math.max(1.3, s.ease - 0.2); s.relearn = s.interval; s.due = today; s.reps++; s.last = today; }
    else if (rating === 'hard') { s.interval = Math.max(1, Math.round(s.interval * 0.6)); s.due = Math.min(s.due, today + s.interval); }
    return s;
  }
  s.reps++;
  const late = Math.max(0, today - s.due);
  if (rating === 'again') {
    if (!s.relearn) { s.lapses++; s.relearn = s.interval; }
    s.ease = Math.max(1.3, s.ease - 0.2); s.due = today;
  } else if (s.relearn) {
    const k = { hard: 0.1, good: 0.25, easy: 0.4 }[rating];
    s.interval = Math.max(rating === 'easy' ? 2 : 1, Math.round(s.relearn * k)); s.relearn = 0; s.due = today + s.interval;
  } else {
    const i = s.interval;
    if (rating === 'hard') { s.interval = Math.max(i + (i > 2 ? 1 : 0), Math.round(i * 1.2)); s.ease = Math.max(1.3, s.ease - 0.15); }
    if (rating === 'good') s.interval = Math.max(i + 1, Math.round((i + late / 2) * s.ease));
    if (rating === 'easy') { s.interval = Math.max(i + 2, Math.round((i + late) * s.ease * 1.3)); s.ease = Math.min(3, s.ease + 0.15); }
    s.interval = Math.min(CAP, s.interval); s.due = today + s.interval;
  }
  s.last = today;
  return s;
}
export function gapText(srs, rating, today = dayNum()) {
  const n = rate(srs, rating, today);
  if (n.due <= today) return 'today';
  if (today < srs.due && !srs.relearn && (rating === 'good' || rating === 'easy')) return 'no change';
  const d = n.due - today;
  return d === 1 ? '1 day' : d < 60 ? `${d} days` : `${Math.round(d / 30)} months`;
}
export const statusOf = (p) => (!p?.srs ? 'new' : p.srs.interval >= MASTERED && !p.srs.relearn ? 'mastered' : 'learning');
export const isDue = (p, today = dayNum()) => !!p?.srs && p.srs.due <= today;

// Higher means weaker. Recent ratings count most.
export function weakness(p) {
  if (!p?.srs) return -1;
  const h = (p.hist || []).slice(-8), w = { again: 1, hard: 0.6, good: 0.2, easy: 0 };
  let sum = 0, tot = 0;
  h.forEach((r, i) => { const k = i + 1; sum += w[r] * k; tot += k; });
  return (tot ? sum / tot : 0.35) + (2.5 - p.srs.ease) * 0.4 + (p.srs.relearn ? 0.3 : 0) - Math.min(p.srs.interval, 60) / 300;
}
