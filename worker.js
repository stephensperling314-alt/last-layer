// Runs the solver away from the screen so nothing stutters.
import { initSolver, solve } from './solver.js';
import { officialScramble, caseScramble } from './scramble.js';
import { algStr } from './cube.js';
initSolver();
self.onmessage = ({ data: { id, type, state, algs } }) => {
  try {
    const out = type === 'official' ? officialScramble() : type === 'case' ? caseScramble(state, algs) : algStr(solve(state, { maxLen: 20, slice: 250 }));
    self.postMessage({ id, out });
  } catch (e) { self.postMessage({ id, error: String(e) }); }
};
self.postMessage({ ready: true });
