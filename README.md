# The Mycelium Atlas

A 3D birchwood forest-floor puzzle, surveyed plate by plate.
Grow the pale thread from the mother colony to every glowing
root knot before the spore purse empties.

**Play:** https://namdev-muse.github.io/mycelium-atlas/
*(v1.0.0 — rot, rain and slugs awake from grove VII. Run locally with
`npm run serve` and open http://localhost:8997/.)*

![The atlas plate menu](docs/screenshots/menu.png)

## How to play

- Click a lit tile beside the glowing hyphal tip — or grow with
  the **arrow keys / WASD** — to extend the thread one tile.
- The thread persists and can never cross itself, stone, or the
  grove edge. Refusals are named and free.
- **Moss** costs 1 spore, **dry ochre** costs 2, **amber
  nutrient** refunds 1 — so the shortest route is rarely the
  cheapest. Feed every root knot before the purse empties.
- Rank **S** at par growths, **A** within two, **B** inside the
  purse. Par is solver-certified optimal.
- **Shift+R** surveys anew, **P** pauses, **M** mutes,
  **Esc** returns to the atlas plates.

Only legal tiles are lit, with their cost in pips — the atlas
never suggests a route.

From grove VII the signs wake. **Rot** (VII) blocks the thread
and spreads toward the tip every 5th growth. **Rain** (VIII)
wets the driest row every 4th growth — dry ochre there costs 1
until the next shower. The **slug** (IX) grazes every 4th
growth, severing the oldest thread beside it; all beyond
withers away and can be regrown. Groves X–XII combine them.
The journal chips count down to each firing.

![Growing the thread](docs/screenshots/mid.png)

## Groves

| Plate | Grove | Survey |
|---|---|---|
| I | The First Thread | Learn to grow; feed both knots |
| II | Ochre and Amber | Dry ground is dear, amber gives back |
| III | The Long Survey | Three knots, one purse — plan the route |
| IV | Under the Fallen Birch | A rest beat; dark rot stains, still inert |
| V | The Fern Hollow | Rain sheen pools; order of the knots |
| VI | Sporeprint Hollow | Silver slug trails; the slugs only watch |
| VII | Where the Rot Wakes | Rot blocks and spreads every 5th growth |
| VIII | Rain on the Survey | Showers wet the driest row; time the ochre |
| IX | The Slug Census | The slug severs old thread every 4th growth |
| X | Rot and Rain | Rot eats the routes rain just repriced |
| XI | The Grazed Margin | Wet ochre tempts you to linger for the graze |
| XII | The Whole Atlas | Four knots, every system awake |

## Tech

Vanilla Three.js (0.160.0 via unpkg import map), no build step,
static files. The sim (`physics.js`) is pure and deterministic —
no DOM, no randomness — so every grove is certified by an exact
A\* solver over the full state (ordered trail, rot set, wet
row, slug, fed roots, purse, cadence phase), and bot-tested:
random growth wins ≤5% from grove II on, greedy nearest-root
fails II onward, the solver line wins at par. Ablation solves
prove each system load-bearing: switching rot, rain or slugs
off changes the certified par or the purse it needs.

```sh
npm test          # smoke + bot certification + tail check
npm run render-check
npm run serve     # http://localhost:8997/
```

## License

MIT
