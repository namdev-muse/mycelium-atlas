// The Mycelium Atlas v0.1.0 — bot certification.
// Standard: solver line wins at par rank S; random legal-growth
// bot wins ≤5% from grove II on (teaching grove I may pass
// often); greedy nearest-root bot fails II and III; no-input
// fails everywhere.
import {
  GROVES, parseGrove, createState, grow, legalMoves, solve, key,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

for (const gr of GROVES) {
  const g = parseGrove(gr);
  const sol = solve(g);
  check(`grove ${gr.roman} solver exists`, !!sol);
  if (!sol) continue;

  const st = createState(g);
  for (const p of sol.path.slice(1)) grow(st, p.x, p.y, sol.par);
  check(`grove ${gr.roman} solver wins at par ${sol.par} rank S`,
    st.status === 'won' && st.steps === sol.par && st.rank === 'S');

  const idle = createState(g);
  check(`grove ${gr.roman} no-input fails`,
    idle.status === 'growing' && idle.fed.size === 0);

  let wins = 0;
  const rand = rng(20261229 + gr.id);
  for (let i = 0; i < 300; i++) {
    const s = createState(g);
    while (s.status === 'growing') {
      const moves = legalMoves(s);
      if (!moves.length) break;
      const m = moves[(rand() * moves.length) | 0];
      grow(s, m.x, m.y, sol.par);
    }
    if (s.status === 'won') wins++;
  }
  console.log(`  grove ${gr.roman}: random wins ${wins}/300, par ${sol.par}, budget ${g.budget}`);
  if (gr.id >= 2) check(`grove ${gr.roman} random ≤5%`, wins <= 15, wins + '/300');

  const greedy = createState(g);
  while (greedy.status === 'growing') {
    const moves = legalMoves(greedy);
    if (!moves.length) break;
    const unfed = g.roots.filter((r) => !greedy.fed.has(key(r.x, r.y)));
    moves.sort((a, b) =>
      Math.min(...unfed.map((r) => Math.abs(r.x - a.x) + Math.abs(r.y - a.y))) -
      Math.min(...unfed.map((r) => Math.abs(r.x - b.x) + Math.abs(r.y - b.y))));
    grow(greedy, moves[0].x, moves[0].y, sol.par);
  }
  console.log(`  grove ${gr.roman}: greedy ${greedy.status} in ${greedy.steps} growths, fed ${greedy.fed.size}/${g.roots.length}`);
  if (gr.id >= 2) check(`grove ${gr.roman} greedy nearest-root fails`,
    greedy.status !== 'won', greedy.status);
}

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
