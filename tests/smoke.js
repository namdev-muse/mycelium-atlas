// The Mycelium Atlas v0.4.0 — smoke tests for the pure sim.
import {
  VERSION, GROVES, SEALED_GROVES, SYSTEMS, GROVE_SYSTEMS, GROVE_PARS,
  parseGrove, createState, grow, denial, legalMoves, tipOf, tileAt,
  tileCost, rankFor, solve, countdowns, slugSlideTarget,
  rotSpreadTargets, driestRow, slugGrazeTarget, connectedThread, key,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version 0.4.0', VERSION === '0.4.0', VERSION);
check('12 groves shipped', GROVES.length === 12);
check('no groves sealed', SEALED_GROVES.length === 0);
check('depth systems unsealed at M4',
  SYSTEMS.rot === true && SYSTEMS.rain === true && SYSTEMS.slugs === true);
check('systems bind VII rot / VIII rain / IX slugs / X-XII combined',
  JSON.stringify(GROVE_SYSTEMS) === JSON.stringify({
    7: ['rot'], 8: ['rain'], 9: ['slugs'], 10: ['rot', 'rain'],
    11: ['rain', 'slugs'], 12: ['rot', 'rain', 'slugs'] }));
check('groves I-VI signs inert', GROVES.slice(0, 6)
  .every((gr) => parseGrove(gr).systems.length === 0));

for (const gr of GROVES) {
  const g = parseGrove(gr);
  check(`grove ${gr.roman} rectangular`, gr.map.every((r) => r.length === g.cols));
  check(`grove ${gr.roman} within 8x5`, g.cols <= 8 && g.rows <= 5, g.cols + 'x' + g.rows);
  check(`grove ${gr.roman} one mother colony`,
    g.tiles.filter((t) => t.start).length === 1);
  check(`grove ${gr.roman} has roots`, g.roots.length >= 2);
  const sol = solve(g);
  check(`grove ${gr.roman} solver-certified`, !!sol);
  check(`grove ${gr.roman} recorded par matches solver`,
    sol && sol.par === GROVE_PARS[gr.id] && g.par === sol.par,
    sol && (sol.par + ' vs ' + GROVE_PARS[gr.id]));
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
  // Binding plates carry their signs: VII rot, VIII rain,
  // IX slug, X rot+rain, XI rain+slug, XII all three.
  const signsOf = (gr) => { const s = new Set(); for (const t of parseGrove(gr).tiles) {
    if (t.rotStain) s.add('rot'); if (t.rainSheen) s.add('rain'); if (t.slugTrail) s.add('slug'); } return s; };
  check('grove VII carries rot stains', signsOf(GROVES[6]).has('rot'));
  check('grove VIII carries rain sheen', signsOf(GROVES[7]).has('rain'));
  check('grove IX carries slug trails', signsOf(GROVES[8]).has('slug'));
  check('grove X carries rot+rain signs',
    signsOf(GROVES[9]).has('rot') && signsOf(GROVES[9]).has('rain'));
  check('grove XI carries rain+slug signs',
    signsOf(GROVES[10]).has('rain') && signsOf(GROVES[10]).has('slug'));
  check('grove XII carries all three signs', signsOf(GROVES[11]).size === 3);
}

// Binding systems (M4): cadence, denials, solver-line events.
{
  // Rot VII: stains block from the first growth; spread on 5/10.
  const g = parseGrove(GROVES[6]);
  const st = createState(g);
  check('VII rot starts on the two stains', st.rot.size === 2);
  st.trail.push({ x: 0, y: 1 }); // tip beside the stain
  check('rot tile denied by name', /Rot has taken/.test(denial(st, 0, 0) || ''));
  check('rot countdown owned', countdowns(createState(g)).rot === 5);
  const sol = solve(g);
  const st2 = createState(g);
  const rotEvents = [];
  for (const p of sol.path.slice(1)) {
    const e = grow(st2, p.x, p.y, sol.par);
    for (const s of e.systems) if (s.type === 'rot') rotEvents.push(s);
  }
  check('VII rot spreads on 5th and 10th growth',
    rotEvents.length === 2 && rotEvents.every((s) => s.tiles.length >= 1));
  check('VII solver line still wins rank S under rot',
    st2.status === 'won' && st2.rank === 'S');
}
{
  // Rain VIII: shower every 4th growth wets the driest row;
  // dry ochre there costs 1 while wet.
  const g = parseGrove(GROVES[7]);
  const sol = solve(g);
  const st = createState(g);
  const rainEvents = [];
  let wetCostSeen = false;
  for (const p of sol.path.slice(1)) {
    const e = grow(st, p.x, p.y, sol.par);
    if (e.wet) wetCostSeen = true;
    for (const s of e.systems) if (s.type === 'rain') rainEvents.push(s);
  }
  check('VIII rain fires every 4th growth', rainEvents.length === 4);
  check('VIII shower wets a row', rainEvents.every((s) => s.wetRow >= 0));
  check('VIII solver line grows through wet ochre at cost 1', wetCostSeen);
  check('VIII solver line wins rank S under rain',
    st.status === 'won' && st.rank === 'S');
  const st2 = createState(g);
  st2.wetRow = 1;
  check('wet-row dry tile costs 1 in legal moves',
    legalMoves(st2).every((m) => m.cost === tileCost(m.tile, 1)));
}
{
  // Slugs IX: graze severs oldest adjacent thread, withering
  // beyond; solver line is grazed and still wins at par.
  const g = parseGrove(GROVES[8]);
  const sol = solve(g);
  const st = createState(g);
  check('IX slug on its marked start', st.slug.x === 3 && st.slug.y === 0);
  const slugEvents = [];
  for (const p of sol.path.slice(1)) {
    const e = grow(st, p.x, p.y, sol.par);
    for (const s of e.systems) if (s.type === 'slug') slugEvents.push(s);
  }
  check('IX slug acts every 4th growth', slugEvents.length === 4);
  check('IX slug grazes and withers thread',
    slugEvents.some((s) => s.action === 'graze' && s.withered.length >= 1));
  check('IX solver line wins rank S under the slug',
    st.status === 'won' && st.rank === 'S');
  // Unit graze: oldest adjacent severed, tip retreats, fed roots
  // stay fed, nutrient refunds are not paid twice.
  const u = createState(g);
  u.trail = [{ ...g.start }, { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 }];
  u.slug = { x: 3, y: 3 };
  u.steps = 3;
  u.fed.add(key(5, 4));
  const ev = grow(u, 6, 4); // 4th growth: slug grazes (3,4)
  const graze = ev.systems.find((s) => s.type === 'slug');
  check('graze severs oldest adjacent thread',
    graze && graze.action === 'graze' && graze.severed.x === 3 && graze.severed.y === 4);
  check('withered thread empties and tip retreats to colony',
    u.trail.length === 1 && tipOf(u).x === g.start.x);
  check('fed roots stay fed after withering', u.fed.size === 1);
  check('slug slides onto severed tile', u.slug.x === 3 && u.slug.y === 4);
  check('slug tile denied by name',
    /slug is there/.test(denial(u, 3, 4) || ''));
  const slide = slugSlideTarget(g, new Set([key(g.start.x, g.start.y)]),
    new Set(), { x: 3, y: 0 });
  check('slug slides toward thread when nothing grazeable', !!slide);
}
{
  // Ablation: each binding system changes the certified line.
  // (Measured M4; one solve per assertion.)
  const par = (id, opts) => { const s = solve(parseGrove(GROVES[id - 1]), opts); return s ? s.par : null; };
  check('ablation VII: rot costs purse (14 cannot win, rot-off can)',
    par(7, { budget: 14 }) !== 14 && par(7, { budget: 14, systems: [] }) === 14);
  check('ablation VIII: rain saves purse (19 wins only with rain)',
    par(8, { budget: 19 }) === 18 && par(8, { budget: 19, systems: [] }) !== 18);
  check('ablation IX: slug changes par (19 with, 20 without)',
    par(9, { systems: [] }) === 20);
  check('ablation X: rot adds a growth, rain saves purse',
    par(10, { systems: ['rain'] }) === 16 &&
    par(10, { budget: 17, systems: ['rot'] }) !== 17);
  check('ablation XI: slug adds growths, rain saves purse',
    par(11, { systems: ['rain'] }) === 16 &&
    par(11, { systems: ['slugs'] }) !== 18);
  check('ablation XII: every system load-bearing',
    par(12, { systems: ['rain', 'slugs'] }) === 22 &&
    par(12, { systems: ['rot', 'slugs'] }) !== 23 &&
    par(12, { systems: ['rot', 'rain'] }) !== 23);
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
