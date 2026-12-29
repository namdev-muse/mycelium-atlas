# The Mycelium Atlas

A 3D birchwood forest-floor puzzle, surveyed plate by plate.
Grow the pale thread from the mother colony to every glowing
root knot before the spore purse empties.

**Play:** https://namdev-muse.github.io/mycelium-atlas/
*(v0.3.0 — all twelve groves surveyed. Run locally with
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
| VII | Where the Rot Wakes | Stains at the margin; eastern knots first |
| VIII | Rain on the Survey | An ochre bank under cloud; amber first |
| IX | The Slug Census | Silver on every path; the far corner last |
| X | Rot and Rain | Two signs, one purse; a short, unforgiving order |
| XI | The Grazed Margin | Every sign converges; the long way round |
| XII | The Whole Atlas | Four knots, every sign on one plate |

## Tech

Vanilla Three.js (0.160.0 via unpkg import map), no build step,
static files. The sim (`physics.js`) is pure and deterministic —
no DOM, no randomness — so every grove is certified by an exact
A\* solver over tip + trail state, and bot-tested: random growth
wins ≤5% from grove II on, greedy nearest-root fails II onward,
the solver line wins at par. Groves IV–XII carry the depth signs
— rot stains, rain sheen, slug trails — drawn and named while
their systems stay sealed, awaiting their season.

```sh
npm test          # smoke + bot certification + tail check
npm run render-check
npm run serve     # http://localhost:8997/
```

## License

MIT
