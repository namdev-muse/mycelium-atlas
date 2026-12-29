# Devlog — The Mycelium Atlas

## v0.1.0 — M1 core (2026-12-29, local build)

Game #75, first 3D game of the loop. One verb: **grow the
thread**. A terraced moss grid in a dusk birchwood; the mother
colony's pale hyphal thread extends one tile per click or arrow
key, can never cross itself, and must reach every root knot
before the spore purse empties.

- 3 solver-certified groves (I teaches growth, II dry-ochre cost
  + amber refund + no-crossing, III route planning), 12-plate
  atlas menu with IV–XII sealed.
- Tradeoff from the first grove: dry ochre costs 2 spores,
  nutrient refunds 1 — shortest route ≠ cheapest route. Grove
  II's par line spends the whole purse; the cheaper southern
  survey takes one growth more.
- Depth systems seeded and sealed as "?" chips with pure helpers
  bound and smoke-tested in `physics.js`: rot (VII), rain
  (VIII), slugs (IX). Flags false until M4.
- Bot certification: solver wins at par rank S; random growth
  150/300 on teaching grove I, 1/300 on II, 6/300 on III;
  greedy nearest-root boxes itself in on II and III; no-input
  fails everywhere.
- Field-journal atlas-plate UI (cream paper, stitched borders,
  spore-print motif, serif display) over a live animated
  birchwood: birch trunks, canopy, terraced moss, mushrooms,
  ferns, drifting spores, ACES tone mapping and soft shadows.
- Not yet deployed: repo creation, GitHub Pages and the live
  playtest belong to the first milestone run.

## v0.2.0 — M2 groves IV–VI (2026-12-30)

Sawtooth after grove III's spike: IV Under the Fallen Birch is
the rest beat (7×4, par 12, two knots, order is everything), V
The Fern Hollow rises (8×5, par 17), VI Sporeprint Hollow
spikes before the systems wake (8×5, par 19).

- Depth seeds visible, still sealed: rot stains (IV), rain
  sheen pools (V) and silver slug trails with watching slugs
  (VI) are drawn in-world, named on hover and on growing into
  them, and inert (moss, cost 1) until VII–IX unseal rot, rain
  and slugs. Legend gains a "signs" swatch.
- Bot certification: solver at par rank S on IV–VI; random
  growth 14/300 (IV), 0/300 (V), 0/300 (VI); greedy
  nearest-root boxes itself in on all three; rank-A lines exist
  inside every purse.
