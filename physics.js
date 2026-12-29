// The Mycelium Atlas v0.4.0 — pure deterministic sim.
// No DOM, no randomness: the grove, the thread, spore costs,
// denials and ranks are all decided here so tests can certify
// every grove with an exact solver.
//
// One verb: grow the thread. The mother colony sits on the start
// tile; each growth extends the hyphal tip one tile (4-way). The
// thread trail persists and can never be crossed. Win: the thread
// reaches every root knot before the spore budget runs out.
// Dry ochre tiles cost 2 spores; nutrient tiles refund 1 spore
// the first time the thread grows into them — so the shortest
// route is not always the cheapest. Par is the solver-optimal
// number of growths; rank S at par, A at par+2, B inside budget.

export const VERSION = '0.4.0';

// Depth systems, seeded at M1–M3 as inert signs, unsealed at M4:
// rot wakes in VII, rain in VIII, slugs in IX, combined X–XII.
// SYSTEMS says the season has turned; each grove's own `systems`
// list (attached by parseGrove) says which rules bind there.
export const SYSTEMS = Object.freeze({ rot: true, rain: true, slugs: true });

// Binding rules per grove. I–VI keep the signs inert so each
// system is taught at first contact (VII/VIII/IX) before the
// combinations (X rot+rain, XI rain+slugs, XII all three).
export const GROVE_SYSTEMS = Object.freeze({
  7: ['rot'], 8: ['rain'], 9: ['slugs'],
  10: ['rot', 'rain'], 11: ['rain', 'slugs'],
  12: ['rot', 'rain', 'slugs'],
});
// The one slug's marked start tile in each slug grove (a 'g'
// trail tile; the other trails are only silver).
export const SLUG_STARTS = Object.freeze({
  9: { x: 3, y: 0 }, 11: { x: 0, y: 0 }, 12: { x: 7, y: 4 },
});
// Solver-certified pars, recorded so the browser never has to
// solve a late grove at load; tests re-certify every entry.
export const GROVE_PARS = Object.freeze({
  1: 6, 2: 11, 3: 18, 4: 12, 5: 17, 6: 19,
  7: 14, 8: 18, 9: 19, 10: 17, 11: 18, 12: 23,
});
// System cadences, in growths.
export const CADENCE = Object.freeze({ rot: 5, rain: 4, slugs: 4 });

export const DIRS = Object.freeze([
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
]);

// Grove maps: S mother colony, R root knot, # rock, d dry ochre
// (cost 2), n nutrient (refund 1), . moss (cost 1). Depth seeds
// (M2, still sealed — inert moss, cost 1, drawn and named so the
// player learns the signs before VII–IX): r rot stain, w rain
// sheen, g slug trail.
export const GROVES = [
  {
    id: 1, roman: 'I', name: 'The First Thread', sub: 'Birch shade, early dusk',
    budget: 9,
    hint: 'Click a lit tile beside the glowing tip — or use the arrow keys — to grow. Feed both root knots.',
    map: [
      'S..R.',
      '.#...',
      '..n.R',
    ],
  },
  {
    id: 2, roman: 'II', name: 'Ochre and Amber', sub: 'The dry bank',
    budget: 12,
    hint: 'Dry ochre costs two spores; amber nutrient gives one back. The thread can never cross itself.',
    map: [
      '..n..#R',
      'S.dd...',
      '..ddd#.',
      '...n..R',
    ],
  },
  {
    id: 3, roman: 'III', name: 'The Long Survey', sub: 'Three knots, one purse',
    budget: 20,
    hint: 'Plan the whole route before you spend: order, ochre and amber all pull on the same purse.',
    map: [
      'S..#..R.',
      '.#dd#.#.',
      '..dn..#.',
      '.#.ddn..',
      'R...#..R',
    ],
  },
  {
    id: 4, roman: 'IV', name: 'Under the Fallen Birch', sub: 'Rot stains on the bark',
    budget: 13,
    hint: 'Dark rot stains mark the fallen birch — inert, for now. One root lies south, one north-east; order is everything.',
    map: [
      'S.r#..R',
      '.#.#.#.',
      '..r.d#.',
      'R.dn.r.',
    ],
  },
  {
    id: 5, roman: 'V', name: 'The Fern Hollow', sub: 'Where the rain pools',
    budget: 20,
    hint: 'Rain sheen pools in the hollow — wet moss, still one spore. Showers proper come at grove VIII; here, mind the order of the knots.',
    map: [
      '..Rwd...',
      'S....wR.',
      'dwdn.#.n',
      '#...#d##',
      'Rd#..w..',
    ],
  },
  {
    id: 6, roman: 'VI', name: 'Sporeprint Hollow', sub: 'Silver trails, watching slugs',
    budget: 23,
    hint: 'Silver slug trails cross the sporeprint — the slugs only watch, for now. Three knots, one long purse: spend it like a surveyor.',
    map: [
      'S.g...##',
      '...dd#R.',
      'd..#g...',
      '.nd#.n.g',
      '.R.g#Rd.',
    ],
  },
  {
    id: 7, roman: 'VII', name: 'Where the Rot Wakes', sub: 'Stains at the margin',
    budget: 17,
    hint: 'The rot has woken: dark tiles block the thread, and every 5th growth each rot tile spreads toward the tip. Race it to the knots.',
    map: [
      'r..R....',
      '.##..#R.',
      'S..dd...',
      '.#....#.',
      '..n...Rr',
    ],
  },
  {
    id: 8, roman: 'VIII', name: 'Rain on the Survey', sub: 'Ochre under cloud',
    budget: 20,
    hint: 'Rain: every 4th growth a shower wets the driest row — dry ochre there costs 1 until the next shower. Time the ochre crossing.',
    map: [
      'Rn..#..R',
      '.dddddd.',
      '..#..#..',
      'wddddddw',
      '.S...n.R',
    ],
  },
  {
    id: 9, roman: 'IX', name: 'The Slug Census', sub: 'Silver on every path',
    budget: 23,
    hint: 'The slug grazes every 4th growth: it severs the oldest thread beside it, and all beyond withers. Keep the old thread out of reach.',
    map: [
      'g..g#...',
      '#.....#d',
      '..d#..dR',
      '.#.R..#g',
      'R#S..#.g',
    ],
  },
  {
    id: 10, roman: 'X', name: 'Rot and Rain', sub: 'Rot eats, rain reprices',
    budget: 18,
    hint: 'Rot and rain together: the shower reprices the ochre while the rot eats the cheap routes. A short survey, unforgiving order.',
    map: [
      'r..R....',
      '.#..w.#.',
      'S..##.R.',
      '##dddd#.',
      '#.n.R..r',
    ],
  },
  {
    id: 11, roman: 'XI', name: 'The Grazed Margin', sub: 'Wet ochre, hungry slug',
    budget: 19,
    hint: 'Rain and the slug: wet ochre tempts you to linger, and lingering feeds the graze. Keep moving, spend nothing twice.',
    map: [
      'g..R#..R',
      '.dddddd.',
      '..#..#..',
      'w..n...w',
      '.S..#..R',
    ],
  },
  {
    id: 12, roman: 'XII', name: 'The Whole Atlas', sub: 'Four knots, every system awake',
    budget: 25,
    hint: 'Four knots, every system awake: rot spreads, rain reprices, the slug grazes. Survey the whole atlas before the first growth.',
    map: [
      'r.R...Rr',
      '.#dddd#.',
      '..S.wn..',
      '.#dddd#.',
      '.R....Rg',
    ],
  },
];

// All twelve plates are surveyed; M4 unseals the systems.
export const SEALED_GROVES = [];

export function parseGrove(grove) {
  const rows = grove.map.length;
  const cols = grove.map[0].length;
  const tiles = [];
  let start = null;
  const roots = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = grove.map[y][x];
      const tile = {
        x, y, ch,
        rock: ch === '#',
        dry: ch === 'd',
        nutrient: ch === 'n',
        rotStain: ch === 'r',
        rainSheen: ch === 'w',
        slugTrail: ch === 'g',
        root: ch === 'R',
        start: ch === 'S',
      };
      tiles.push(tile);
      if (tile.start) start = { x, y };
      if (tile.root) roots.push({ x, y });
    }
  }
  return {
    ...grove, cols, rows, tiles, start, roots,
    systems: GROVE_SYSTEMS[grove.id] || [],
    par: GROVE_PARS[grove.id] ?? null,
    slugStart: SLUG_STARTS[grove.id] || null,
  };
}

export const key = (x, y) => x + ',' + y;
export const tileAt = (g, x, y) =>
  (x < 0 || y < 0 || x >= g.cols || y >= g.rows) ? null : g.tiles[y * g.cols + x];

// Spore cost of growing into a tile. wetRow (rain, M4) makes dry
// tiles in that row cost 1; -1 means no shower has fallen.
export function tileCost(tile, wetRow = -1) {
  if (!tile || tile.rock) return Infinity;
  if (tile.dry && tile.y !== wetRow) return 2;
  return 1;
}

// opts.systems overrides the grove's binding systems (ablation
// evidence: solve the same grove with one rule switched off).
// opts.budget overrides the purse the same way.
export function createState(grove, opts = {}) {
  const g = grove.tiles ? grove : parseGrove(grove);
  const systems = new Set(opts.systems ?? g.systems);
  return {
    grove: g,
    systems,
    trail: [{ ...g.start }],       // ordered; last entry is the tip
    spores: opts.budget ?? g.budget,
    budget: opts.budget ?? g.budget,
    steps: 0,
    fed: new Set(),                 // root keys already fed
    claimed: new Set(),             // nutrient keys already refunded
    // Binding depth-system state (M4). Rot starts on the 'r'
    // stains; no row is wet until the first shower; the slug
    // sits on its marked start tile.
    rot: systems.has('rot')
      ? new Set(g.tiles.filter((t) => t.rotStain).map((t) => key(t.x, t.y)))
      : new Set(),
    wetRow: -1,
    slug: systems.has('slugs') && (opts.slugStart ?? g.slugStart)
      ? { ...(opts.slugStart ?? g.slugStart) } : null,
    status: 'growing',              // growing | won | starved | boxed
    rank: null,
  };
}

export function cloneState(state) {
  return {
    ...state,
    trail: state.trail.map((t) => ({ ...t })),
    fed: new Set(state.fed),
    claimed: new Set(state.claimed),
    rot: new Set(state.rot),
    slug: state.slug ? { ...state.slug } : null,
  };
}

// Growths until each binding system next fires (for the chips).
export function countdowns(state) {
  const out = {};
  for (const name of state.systems)
    out[name] = CADENCE[name] - (state.steps % CADENCE[name]);
  return out;
}

export const tipOf = (state) => state.trail[state.trail.length - 1];
export const inTrail = (state, x, y) => state.trail.some((t) => t.x === x && t.y === y);

// Why a growth would be refused, named for the player — or null
// if the growth is legal. Denials are always free.
export function denial(state, x, y) {
  const g = state.grove;
  if (state.status !== 'growing') return 'The survey is settled — restart to grow again.';
  const tile = tileAt(g, x, y);
  if (!tile) return 'Beyond the grove edge — the thread stays on the moss.';
  const tip = tipOf(state);
  if (Math.abs(x - tip.x) + Math.abs(y - tip.y) !== 1)
    return 'The tip can only reach the tile beside it.';
  if (tile.rock) return 'Stone. The thread cannot grow through rock.';
  if (inTrail(state, x, y)) return 'Your own thread lies there — it cannot be crossed.';
  if (state.rot.has(key(x, y)))
    return 'Rot has taken that tile — the thread cannot grow there.';
  if (state.slug && state.slug.x === x && state.slug.y === y)
    return 'The slug is there, grazing. The thread cannot grow under it.';
  const cost = tileCost(tile, state.wetRow);
  if (cost > state.spores)
    return tile.dry && cost === 2
      ? 'Dry ochre costs two spores — the purse holds ' + state.spores + '.'
      : 'No spores left to grow with.';
  return null;
}

export function legalMoves(state) {
  const tip = tipOf(state);
  const moves = [];
  for (const d of DIRS) {
    const x = tip.x + d.dx, y = tip.y + d.dy;
    if (!denial(state, x, y)) {
      const tile = tileAt(state.grove, x, y);
      moves.push({ x, y, dir: d.name, cost: tileCost(tile, state.wetRow), tile });
    }
  }
  return moves;
}

export function rankFor(steps, par) {
  if (steps <= par) return 'S';
  if (steps <= par + 2) return 'A';
  return 'B';
}

// Fire the binding depth systems whose cadence this growth hit,
// in a fixed order — rain, then rot, then the slug — so combined
// groves are deterministic. Returns named system events.
function fireSystems(state) {
  const g = state.grove;
  const events = [];
  const trailKeys = () => new Set(state.trail.map((t) => key(t.x, t.y)));
  if (state.systems.has('rain') && state.steps % CADENCE.rain === 0) {
    state.wetRow = driestRow(g, trailKeys(), state.rot);
    events.push({ type: 'rain', wetRow: state.wetRow });
  }
  if (state.systems.has('rot') && state.steps % CADENCE.rot === 0) {
    const fresh = rotSpreadTargets(g, trailKeys(), state.rot, tipOf(state), state.slug);
    for (const k of fresh) state.rot.add(k);
    events.push({
      type: 'rot',
      tiles: fresh.map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; }),
    });
  }
  if (state.systems.has('slugs') && state.slug && state.steps % CADENCE.slugs === 0) {
    const from = { ...state.slug };
    const graze = slugGrazeTarget(g, state.trail, state.slug);
    if (graze) {
      state.slug = { x: graze.x, y: graze.y };
      const before = state.trail;
      const remaining = before.filter((t) => !(t.x === graze.x && t.y === graze.y));
      const alive = connectedThread(g, new Set(remaining.map((t) => key(t.x, t.y))));
      state.trail = remaining.filter((t) => alive.has(key(t.x, t.y)));
      const withered = remaining.filter((t) => !alive.has(key(t.x, t.y)));
      events.push({
        type: 'slug', action: 'graze', from, to: { ...state.slug },
        severed: { x: graze.x, y: graze.y }, withered,
      });
    } else {
      const slide = slugSlideTarget(g, trailKeys(), state.rot, state.slug);
      if (slide) state.slug = { ...slide };
      events.push({
        type: 'slug', action: slide ? 'slide' : 'stay',
        from, to: { ...state.slug }, severed: null, withered: [],
      });
    }
  }
  return events;
}

// Grow the tip into (x, y). Returns an event describing what
// happened; on denial the state is untouched and the event names
// the refusal. Mutates state on success. Binding systems fire
// after the growth (never on the winning growth — the survey is
// settled), then starved/boxed is judged on the settled board.
export function grow(state, x, y, par = Infinity) {
  const why = denial(state, x, y);
  if (why) return { ok: false, denial: why };
  const tile = tileAt(state.grove, x, y);
  const cost = tileCost(tile, state.wetRow);
  state.spores -= cost;
  state.steps += 1;
  state.trail.push({ x, y });
  const event = {
    ok: true, x, y, cost, refund: 0, fedRoot: false,
    dry: tile.dry, wet: tile.dry && tile.y === state.wetRow,
    nutrient: tile.nutrient, systems: [], rotWarning: false,
    seed: tile.rotStain ? 'rot' : tile.rainSheen ? 'rain' : tile.slugTrail ? 'slug' : null,
  };
  if (tile.nutrient && !state.claimed.has(key(x, y))) {
    state.claimed.add(key(x, y));
    state.spores += 1;
    event.refund = 1;
  }
  if (tile.root && !state.fed.has(key(x, y))) {
    state.fed.add(key(x, y));
    event.fedRoot = true;
  }
  if (state.fed.size === state.grove.roots.length) {
    state.status = 'won';
    state.rank = rankFor(state.steps, par);
    event.won = true;
  } else {
    event.systems = fireSystems(state);
    // Growing (or ending up) beside rot is named as a warning.
    const tip = tipOf(state);
    event.rotWarning = state.systems.has('rot') && DIRS.some((d) =>
      state.rot.has(key(tip.x + d.dx, tip.y + d.dy)));
    if (legalMoves(state).length === 0) {
      // No affordable legal growth remains: starved if spores are
      // the binding constraint, boxed if the thread (or the rot,
      // or the slug) penned it in.
      const anyOpen = DIRS.some((d) => {
        const t = tileAt(state.grove, tip.x + d.dx, tip.y + d.dy);
        return t && !t.rock && !inTrail(state, t.x, t.y) &&
          !state.rot.has(key(t.x, t.y)) &&
          !(state.slug && state.slug.x === t.x && state.slug.y === t.y);
      });
      state.status = anyOpen ? 'starved' : 'boxed';
      event.failed = state.status;
    }
  }
  event.spores = state.spores;
  event.steps = state.steps;
  event.fedCount = state.fed.size;
  return event;
}

// ---- Exact solver -------------------------------------------------
// A* over the full deterministic state, simulated through grow()
// itself so solver and game can never drift: ordered trail (the
// slug grazes the OLDEST thread and the tip retreats to the
// newest survivor, so order is state), rot set, wet row, slug
// position, fed roots, claimed nutrients, spores, and the step
// count modulo the binding cadences (20 when all three bind).
// Dominance: a state reached in no more growths with no fewer
// spores makes the other copy useless. Heuristic: the farthest
// unfed root still needs at least its Manhattan distance in
// growths (the slug only ever moves the tip backwards).
// opts.systems / opts.budget give ablation solves.
export function solve(grove, opts = {}) {
  const g = grove.tiles ? grove : parseGrove(grove);
  const idx = (x, y) => y * g.cols + x;
  const lcm = (a, b) => (a * b) / gcd(a, b);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const start0 = createState(g, opts);
  const period = [...start0.systems].reduce((p, s) => lcm(p, CADENCE[s]), 1);
  const heuristic = (state) => {
    const tip = tipOf(state);
    let h = 0;
    for (const r of g.roots) {
      if (!state.fed.has(key(r.x, r.y))) {
        const d = Math.abs(r.x - tip.x) + Math.abs(r.y - tip.y);
        if (d > h) h = d;
      }
    }
    return h;
  };
  const stateKey = (state) => [
    state.trail.map((t) => idx(t.x, t.y)).join('.'),
    [...state.rot].sort().join('.'),
    state.wetRow,
    state.slug ? idx(state.slug.x, state.slug.y) : -1,
    [...state.fed].sort().join('.'),
    [...state.claimed].sort().join('.'),
    state.steps % period,
  ].join('|');
  // Binary heap on f, ties toward the smaller heuristic.
  const heap = [];
  const heapPush = (node) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f < heap[i].f || (heap[p].f === heap[i].f && heap[p].h <= heap[i].h)) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const heapPop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && (heap[l].f < heap[m].f || (heap[l].f === heap[m].f && heap[l].h < heap[m].h))) m = l;
        if (r < heap.length && (heap[r].f < heap[m].f || (heap[r].f === heap[m].f && heap[r].h < heap[m].h))) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const seen = new Map(); // key -> [{steps, spores}] Pareto frontier
  const dominated = (state) => {
    const list = seen.get(stateKey(state));
    return !!list && list.some((e) => e.steps <= state.steps && e.spores >= state.spores);
  };
  const remember = (state) => {
    const k = stateKey(state);
    const list = (seen.get(k) || []).filter(
      (e) => !(state.steps <= e.steps && state.spores >= e.spores));
    list.push({ steps: state.steps, spores: state.spores });
    seen.set(k, list);
  };
  remember(start0);
  heapPush({ state: start0, h: heuristic(start0), f: heuristic(start0), parent: null, move: null });
  let expansions = 0;
  while (heap.length) {
    const node = heapPop();
    const state = node.state;
    expansions++;
    if (state.status === 'won') {
      const moves = [];
      for (let n = node; n && n.move; n = n.parent) moves.push(n.move);
      moves.reverse();
      return {
        par: state.steps,
        path: [{ ...g.start }, ...moves],
        spent: state.budget - state.spores,
        sporesLeft: state.spores,
        expansions,
      };
    }
    if (state.status !== 'growing') continue;
    for (const move of legalMoves(state)) {
      const next = cloneState(state);
      grow(next, move.x, move.y);
      if (next.status !== 'growing' && next.status !== 'won') continue;
      if (dominated(next)) continue;
      remember(next);
      const h = heuristic(next);
      heapPush({ state: next, h, f: next.steps + h, parent: node, move: { x: move.x, y: move.y } });
    }
  }
  return null;
}

// ---- M4 depth-system helpers (pure, bound, tested) ----------------

// Rot (VII): every 5th growth, each rot tile spreads to one
// adjacent ungrown, non-rock, non-root tile — the one nearest the
// tip, ties broken N/E/S/W; sources processed in reading order,
// and a tile claimed by an earlier source cannot be claimed
// again. Rotted tiles block growth. Returns the new rot keys.
export function rotSpreadTargets(g, trailKeys, rotKeys, tip, slug = null) {
  const claimed = new Set();
  const sources = [...rotKeys]
    .map((k) => k.split(',').map(Number))
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [rx, ry] of sources) {
    let bestTile = null;
    for (const d of DIRS) {
      const x = rx + d.dx, y = ry + d.dy;
      const tile = tileAt(g, x, y);
      if (!tile || tile.rock || tile.root || tile.start) continue;
      const k = key(x, y);
      if (trailKeys.has(k) || rotKeys.has(k) || claimed.has(k)) continue;
      if (slug && slug.x === x && slug.y === y) continue;
      const dist = Math.abs(x - tip.x) + Math.abs(y - tip.y);
      if (!bestTile || dist < bestTile.dist) bestTile = { k, dist };
    }
    if (bestTile) claimed.add(bestTile.k);
  }
  return [...claimed];
}

// Rain (VIII): every 4th growth, a shower wets the driest row —
// the row holding the most dry tiles the thread has not grown
// into (ties: the northernmost row). Dry tiles in the wet row
// cost 1 until the next shower; only one row is wet at a time.
export function driestRow(g, trailKeys, rotKeys = new Set()) {
  let bestRow = -1, bestCount = 0;
  for (let y = 0; y < g.rows; y++) {
    let count = 0;
    for (let x = 0; x < g.cols; x++) {
      const t = tileAt(g, x, y);
      if (t.dry && !trailKeys.has(key(x, y)) && !rotKeys.has(key(x, y))) count++;
    }
    if (count > bestCount) { bestCount = count; bestRow = y; }
  }
  return bestRow;
}

// Slugs (IX): a slug sits on its start tile. Every 4th growth it
// grazes: if any thread tile beside it is grazeable (not the
// mother colony, not a root knot), it severs the oldest such
// tile and slides onto it. Thread no longer connected to the
// mother colony withers away (those tiles empty and can be
// regrown; nutrient refunds are not paid twice, roots already
// fed stay fed, and the tip retreats to the newest surviving
// tile). If nothing beside it is grazeable, the slug slides one
// tile toward the nearest thread tile (BFS over empty non-rock
// tiles, ties N/E/S/W) — or stays put if penned in.
export function slugGrazeTarget(g, trail, slug) {
  let best = null;
  trail.forEach((t, order) => {
    if (Math.abs(t.x - slug.x) + Math.abs(t.y - slug.y) !== 1) return;
    const tile = tileAt(g, t.x, t.y);
    if (tile.start || tile.root) return;
    if (!best || order < best.order) best = { x: t.x, y: t.y, order };
  });
  return best;
}

// If nothing beside the slug is grazeable it slides one tile
// toward the nearest thread tile: BFS distance from the thread
// over empty tiles (not rock, not rot, not a root knot, not the
// mother colony — the slug never sits on those), then the
// adjacent tile with the smallest distance, ties N/E/S/W. It
// stays put when penned in or already as close as it can get
// (beside only the colony or a fed knot, say).
export function slugSlideTarget(g, trailKeys, rotKeys, slug) {
  const passable = (x, y) => {
    const t = tileAt(g, x, y);
    return t && !t.rock && !t.root && !t.start && !rotKeys.has(key(x, y));
  };
  const dist = new Map();
  const queue = [];
  for (const k of trailKeys) { dist.set(k, 0); queue.push(k.split(',').map(Number)); }
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy;
      const k = key(nx, ny);
      if (dist.has(k) || !passable(nx, ny)) continue;
      dist.set(k, dist.get(key(x, y)) + 1);
      queue.push([nx, ny]);
    }
  }
  const here = dist.get(key(slug.x, slug.y)) ?? Infinity;
  let best = null;
  for (const d of DIRS) {
    const x = slug.x + d.dx, y = slug.y + d.dy;
    if (!passable(x, y) || trailKeys.has(key(x, y))) continue;
    const dd = dist.get(key(x, y)) ?? Infinity;
    if (dd < here && (!best || dd < best.dist)) best = { x, y, dist: dd };
  }
  return best ? { x: best.x, y: best.y } : null;
}

// Thread tiles still connected (4-way, through thread) to the
// mother colony after a severing. Everything else withers.
export function connectedThread(g, trailKeys) {
  const alive = new Set();
  const startK = key(g.start.x, g.start.y);
  if (!trailKeys.has(startK)) return alive;
  const queue = [g.start];
  alive.add(startK);
  while (queue.length) {
    const cur = queue.pop();
    for (const d of DIRS) {
      const x = cur.x + d.dx, y = cur.y + d.dy;
      const k = key(x, y);
      if (trailKeys.has(k) && !alive.has(k)) {
        alive.add(k);
        queue.push({ x, y });
      }
    }
  }
  return alive;
}
