// The Mycelium Atlas v0.3.0 — smoke tests for the pure sim.
import {
  VERSION, GROVES, SEALED_GROVES, SYSTEMS, parseGrove, createState,
  grow, denial, legalMoves, tipOf, tileAt, tileCost, rankFor, solve,
  rotSpreadTargets, driestRow, slugGrazeTarget, connectedThread, key,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version 0.3.0', VERSION === '0.3.0', VERSION);
check('12 groves shipped', GROVES.length === 12);
check('no groves sealed at M3', SEALED_GROVES.length === 0);
check('depth systems sealed at M3',
  SYSTEMS.rot === false && SYSTEMS.rain === false && SYSTEMS.slugs === false);

for (const gr of GROVES) {
  const g = parseGrove(gr);
  check(`grove ${gr.roman} rectangular`, gr.map.every((r) => r.length === g.cols));
  check(`grove ${gr.roman} within 8x5`, g.cols <= 8 && g.rows <= 5, g.cols + 'x' + g.rows);
  check(`grove ${gr.roman} one mother colony`,
    g.tiles.filter((t) => t.start).length === 1);
  check(`grove ${gr.roman} has roots`, g.roots.length >= 2);
  const sol = solve(g);
  check(`grove ${gr.roman} solver-certified`, !!sol);
  if (sol) {
    check(`grove ${gr.roman} par inside budget`, sol.spent <= g.budget,
      'spent ' + sol.spent + ' budget ' + g.budget);
    const st = createState(g);
    let allOk = true;
    for (const p of sol.path.slice(1)) allOk = grow(st, p.x, p.y, sol.par).ok && allOk;
    check(`grove ${gr.roman} solver line wins at par rank S`,
      allOk && st.status === 'won' && st.steps === sol.par && st.rank === 'S',
      st.status + ' steps ' + st.steps + ' par ' + sol.par);
  }
}

// Core verb: costs, refunds, denials.
{
  const g = parseGrove(GROVES[1]); // II: dry east, nutrient south
  const st = createState(g);
  check('start tip is mother colony', tipOf(st).x === g.start.x && tipOf(st).y === g.start.y);
  check('legal moves lit at start', legalMoves(st).length >= 2);
  grow(st, g.start.x + 1, g.start.y, 11); // moss, cost 1
  const dry = grow(st, g.start.x + 2, g.start.y, 11); // dry ochre
  check('dry ochre costs 2', dry.ok && dry.cost === 2 && st.spores === g.budget - 3);
  check('crossing own thread denied by name',
    /never be crossed|cannot be crossed/.test(denial(st, g.start.x + 1, g.start.y) || ''));
  check('denial is free', st.steps === 2 && st.spores === g.budget - 3);
  check('non-adjacent denied', /beside it/.test(denial(st, 6, 3) || ''));
  check('off-grove denied', /Beyond the grove/.test(denial(st, -1, 1) || ''));
  const rock = g.tiles.find((t) => t.rock);
  const st2 = createState(g);
  st2.trail.push({ x: rock.x - 1, y: rock.y });
  check('rock denied by name', /Stone/.test(denial(st2, rock.x, rock.y) || ''));
}
{
  // Nutrient refund: grove I south row holds amber at (2,2).
  const g = parseGrove(GROVES[0]);
  const st = createState(g);
  grow(st, 0, 1); grow(st, 0, 2); grow(st, 1, 2);
  const before = st.spores;
  const ev = grow(st, 2, 2);
  check('nutrient refunds 1', ev.ok && ev.refund === 1 && st.spores === before);
}
{
  // Starved vs boxed are distinguished.
  const g = parseGrove(GROVES[1]);
  const st = createState(g);
  st.spores = 1;
  const ev = grow(st, g.start.x, g.start.y - 1); // north moss, cost 1
  check('spending last spore unfed starves or boxes',
    ev.ok && (st.status === 'starved' || st.status === 'boxed'), st.status);
}
check('rank S at par', rankFor(6, 6) === 'S');
check('rank A at par+2', rankFor(8, 6) === 'A');
check('rank B beyond', rankFor(9, 6) === 'B');
check('dry tile cost 2, wet row cost 1',
  tileCost({ dry: true, y: 2, rock: false }) === 2 &&
  tileCost({ dry: true, y: 2, rock: false }, 2) === 1 &&
  tileCost({ dry: false, y: 0, rock: false }) === 1);

// M4 helpers, bound while sealed.
{
  const g = parseGrove(GROVES[2]);
  const trail = new Set([key(g.start.x, g.start.y)]);
  const targets = rotSpreadTargets(g, trail, new Set([key(4, 1)]), g.start);
  check('rot spreads to one tile per source', targets.length === 1, targets.join(' '));
  const t = targets[0].split(',').map(Number);
  check('rot never takes root/rock/start',
    !tileAt(g, t[0], t[1]).root && !tileAt(g, t[0], t[1]).rock);
  check('driest row found', driestRow(g, trail) >= 0);
  check('driest row none when all dry grown',
    driestRow(g, new Set(g.tiles.filter((x) => x.dry).map((x) => key(x.x, x.y)))) === -1);
  const trailArr = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
  const graze = slugGrazeTarget(g, trailArr, { x: 1, y: 1 });
  check('slug grazes oldest adjacent non-root thread',
    graze && graze.x === 1 && graze.y === 0);
  check('slug ignores mother colony',
    slugGrazeTarget(g, trailArr, { x: 0, y: 1 }) === null);
  const alive = connectedThread(g, new Set([key(0, 0), key(1, 0), key(3, 0), key(4, 0)]));
  check('severed thread withers', alive.size === 2 && alive.has(key(1, 0)) && !alive.has(key(3, 0)));
}

// Depth seeds (M2): drawn, named, inert — cost 1, event names them.
{
  const seedOf = (gr) => parseGrove(gr).tiles.filter(
    (t) => t.rotStain || t.rainSheen || t.slugTrail);
  check('grove IV carries rot stains', seedOf(GROVES[3]).every((t) => t.rotStain) && seedOf(GROVES[3]).length >= 2);
  check('grove V carries rain sheen', seedOf(GROVES[4]).every((t) => t.rainSheen) && seedOf(GROVES[4]).length >= 2);
  check('grove VI carries slug trails', seedOf(GROVES[5]).every((t) => t.slugTrail) && seedOf(GROVES[5]).length >= 2);
  const g = parseGrove(GROVES[3]);
  const st = createState(g);
  grow(st, 1, 0);
  const ev = grow(st, 2, 0); // rot stain
  check('rot stain is inert moss cost 1, named in event',
    ev.ok && ev.cost === 1 && ev.seed === 'rot' && st.spores === g.budget - 2);
  check('seed tiles cost 1', seedOf(GROVES[4]).every((t) => tileCost(t) === 1));
  // M3 plates carry their signs: VII rot, VIII rain, IX slug,
  // X–XII all three signs together.
  const signsOf = (gr) => { const s = new Set(); for (const t of parseGrove(gr).tiles) {
    if (t.rotStain) s.add('rot'); if (t.rainSheen) s.add('rain'); if (t.slugTrail) s.add('slug'); } return s; };
  check('grove VII carries rot stains', signsOf(GROVES[6]).has('rot'));
  check('grove VIII carries rain sheen', signsOf(GROVES[7]).has('rain'));
  check('grove IX carries slug trails', signsOf(GROVES[8]).has('slug'));
  for (const i of [9, 10, 11])
    check(`grove ${GROVES[i].roman} carries all three signs`, signsOf(GROVES[i]).size === 3);
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
