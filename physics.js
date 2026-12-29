// The Mycelium Atlas v0.3.0 — pure deterministic sim.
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

export const VERSION = '0.3.0';

// Depth systems, seeded at M1 and sealed until M4 unseals them.
// The pure helpers below are bound and smoke-tested now; the
// flags stay false so M1 groves play the core verb only.
export const SYSTEMS = Object.freeze({ rot: false, rain: false, slugs: false });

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
    budget: 20,
    hint: 'Rot stains ring the margin — quiet this season. Take the eastern knots first; the western knot is the way home.',
    map: [
      '.....d.r',
      'rn..#.R.',
      '#....S..',
      'R.#..#Rd',
      'rd.#n.#d',
    ],
  },
  {
    id: 8, roman: 'VIII', name: 'Rain on the Survey', sub: 'Ochre under cloud',
    budget: 21,
    hint: 'A bank of dry ochre waits under the cloud. Amber first, then climb — the purse cannot pay for ochre twice.',
    map: [
      'Rn.w...#',
      'dnw..d.d',
      'w...#.R.',
      '.#..R##.',
      '.S...##.',
    ],
  },
  {
    id: 9, roman: 'IX', name: 'The Slug Census', sub: 'Silver on every path',
    budget: 25,
    hint: 'Silver trails cross every path — the census only counts, for now. Three knots, and the far corner last.',
    map: [
      'g..g#...',
      '#.....#d',
      '..d#..dR',
      '.#.R..#g',
      'R#S..#.g',
    ],
  },
  {
    id: 10, roman: 'X', name: 'Rot and Rain', sub: 'Two signs, one purse',
    budget: 18,
    hint: 'Rot stain and rain sheen share this plate — both quiet. A short survey, but the order is unforgiving.',
    map: [
      'wg....R.',
      '.r.#Rn.#',
      '..dd###.',
      '#..#R..S',
      'w....nr#',
    ],
  },
  {
    id: 11, roman: 'XI', name: 'The Grazed Margin', sub: 'Where the trails converge',
    budget: 26,
    hint: 'Every sign converges on the margin. The long way round is the only way — spend nothing twice.',
    map: [
      '#.R#d.R.',
      '#.#.d#.r',
      '#....g..',
      'nS#....R',
      'g...n#.w',
    ],
  },
  {
    id: 12, roman: 'XII', name: 'The Whole Atlas', sub: 'Four knots, every sign',
    budget: 25,
    hint: 'Four knots, every sign on one plate. Survey the whole atlas in your head before the first growth.',
    map: [
      'R..#d..R',
      'r#dn#.#w',
      '..S.....',
      'r#.#dn#.',
      'R...#ggR',
    ],
  },
];

// All twelve plates are surveyed at M3; the depth systems
// themselves stay sealed until M4 unseals them.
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
  return { ...grove, cols, rows, tiles, start, roots };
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

export function createState(grove) {
  const g = grove.tiles ? grove : parseGrove(grove);
  return {
    grove: g,
    trail: [{ ...g.start }],       // ordered; last entry is the tip
    spores: g.budget,
    steps: 0,
    fed: new Set(),                 // root keys already fed
    claimed: new Set(),             // nutrient keys already refunded
    status: 'growing',              // growing | won | starved | boxed
    rank: null,
  };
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
  const cost = tileCost(tile);
  if (cost > state.spores)
    return tile.dry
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
      moves.push({ x, y, dir: d.name, cost: tileCost(tile), tile });
    }
  }
  return moves;
}

export function rankFor(steps, par) {
  if (steps <= par) return 'S';
  if (steps <= par + 2) return 'A';
  return 'B';
}

// Grow the tip into (x, y). Returns an event describing what
// happened; on denial the state is untouched and the event names
// the refusal. Mutates state on success.
export function grow(state, x, y, par = Infinity) {
  const why = denial(state, x, y);
  if (why) return { ok: false, denial: why };
  const tile = tileAt(state.grove, x, y);
  const cost = tileCost(tile);
  state.spores -= cost;
  state.steps += 1;
  state.trail.push({ x, y });
  const event = {
    ok: true, x, y, cost, refund: 0, fedRoot: false,
    dry: tile.dry, nutrient: tile.nutrient,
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
  } else if (legalMoves(state).length === 0) {
    // No affordable legal growth remains: starved if spores are
    // the binding constraint, boxed if the thread penned itself in.
    const tip = tipOf(state);
    const anyOpen = DIRS.some((d) => {
      const t = tileAt(state.grove, tip.x + d.dx, tip.y + d.dy);
      return t && !t.rock && !inTrail(state, t.x, t.y);
    });
    state.status = anyOpen ? 'starved' : 'boxed';
    event.failed = state.status;
  }
  event.spores = state.spores;
  event.steps = state.steps;
  event.fedCount = state.fed.size;
  return event;
}

// ---- Exact solver -------------------------------------------------
// A* over (tip, trail mask). Spores left are a pure function of
// the trail set (budget minus tile costs plus nutrient refunds),
// so they need no separate state dimension. Returns the optimal
// (fewest growths) winning line, or null if the grove cannot be
// won inside its budget.
export function solve(grove) {
  const g = grove.tiles ? grove : parseGrove(grove);
  const idx = (x, y) => y * g.cols + x;
  const rootIdx = g.roots.map((r) => idx(r.x, r.y));
  const startI = idx(g.start.x, g.start.y);
  const netCost = (i) => {
    const t = g.tiles[i];
    return tileCost(t) - (t.nutrient ? 1 : 0);
  };
  // Admissible heuristic: the farthest unfed root still needs at
  // least its Manhattan distance in growths.
  const heuristic = (tipI, mask) => {
    const tx = tipI % g.cols, ty = (tipI / g.cols) | 0;
    let h = 0;
    for (const r of rootIdx) {
      if (!(mask & (1n << BigInt(r)))) {
        const d = Math.abs((r % g.cols) - tx) + Math.abs(((r / g.cols) | 0) - ty);
        if (d > h) h = d;
      }
    }
    return h;
  };
  const startMask = 1n << BigInt(startI);
  const open = [{ tip: startI, mask: startMask, steps: 0, spent: 0, f: heuristic(startI, startMask), parent: null }];
  const best = new Map([[startI + '|' + startMask.toString(), 0]]);
  let expansions = 0;
  while (open.length) {
    // Small groves: linear-scan priority queue is plenty.
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const node = open.splice(bi, 1)[0];
    expansions++;
    if (rootIdx.every((r) => node.mask & (1n << BigInt(r)))) {
      const path = [];
      for (let n = node; n; n = n.parent) path.push({ x: n.tip % g.cols, y: (n.tip / g.cols) | 0 });
      path.reverse();
      return { par: node.steps, path, spent: node.spent, expansions };
    }
    const tx = node.tip % g.cols, ty = (node.tip / g.cols) | 0;
    const sporesLeft = g.budget - node.spent;
    for (const d of DIRS) {
      const x = tx + d.dx, y = ty + d.dy;
      const tile = tileAt(g, x, y);
      if (!tile || tile.rock) continue;
      const i = idx(x, y);
      const bit = 1n << BigInt(i);
      if (node.mask & bit) continue;
      if (tileCost(tile) > sporesLeft) continue;
      const mask = node.mask | bit;
      const steps = node.steps + 1;
      const k = i + '|' + mask.toString();
      if (best.has(k) && best.get(k) <= steps) continue;
      best.set(k, steps);
      open.push({
        tip: i, mask, steps, spent: node.spent + netCost(i),
        f: steps + heuristic(i, mask), parent: node,
      });
    }
  }
  return null;
}

// ---- M4 depth-system helpers (sealed; pure, bound, tested) --------

// Rot (VII): every 5th growth, each rot tile spreads to one
// adjacent ungrown, non-rock, non-root tile — the one nearest the
// tip, ties broken N/E/S/W; sources processed in reading order,
// and a tile claimed by an earlier source cannot be claimed
// again. Rotted tiles block growth. Returns the new rot keys.
export function rotSpreadTargets(g, trailKeys, rotKeys, tip) {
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
export function driestRow(g, trailKeys) {
  let bestRow = -1, bestCount = 0;
  for (let y = 0; y < g.rows; y++) {
    let count = 0;
    for (let x = 0; x < g.cols; x++) {
      const t = tileAt(g, x, y);
      if (t.dry && !trailKeys.has(key(x, y))) count++;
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
