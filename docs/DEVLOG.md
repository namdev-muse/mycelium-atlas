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

## v0.3.0 — M3 full atlas, groves VII–XII (2026-12-30)

All twelve plates surveyed. Sawtooth continues: VII Where the
Rot Wakes (par 16) rests, VIII Rain on the Survey (19) and IX
The Slug Census (20) rise, X Rot and Rain (16) rests short and
unforgiving, XI The Grazed Margin (22) climbs, XII The Whole
Atlas (23, four knots) closes the book. Every new grove carries
its sign — rot stains VII, rain sheen VIII, slug trails IX, all
three together X–XII — drawn and named, still inert: the systems
themselves stay sealed until their season (M4).

- Bot certification: solver at par rank S on VII–XII; random
  growth 2/3/2/3/1/5 of 300; greedy nearest-root boxes itself in
  on all six (fed 2/3, 1/3, 2/3, 1/3, 1/3, 2/4); rank-A lines
  exist inside every purse (slack 2 spores each).
- Menu now lists twelve open plates; sealed-system chips read
  "sealed, for now" and sign readouts no longer promise a grove.

## v0.4.0 — M4 depth systems unsealed (2026-12-30)

The signs wake. Rot binds in VII (blocks, spreads toward the
tip every 5th growth), rain in VIII (every 4th growth a shower
wets the driest row — its ochre costs 1), slugs in IX (every
4th growth the grazer severs the oldest thread beside it, all
beyond withers, tip retreats; otherwise it slides toward the
thread). X combines rot+rain, XI rain+slugs, XII all three.
Journal chips name each owner and count down to its firing;
spread rot, the wet row and the moving slug are all drawn
in-world; every firing is named in the readout.

- The M3 maps could not survive binding rules — rot sealed
  corner roots and the hunting slug killed XI/XII outright —
  so VII, VIII, X, XI and XII were redesigned solver-in-loop
  (interior roots, dry-bank rows, margin stains) and re-parred:
  VII 14, VIII 18, IX 19, X 17, XI 18, XII 23.
- Solver extended to the full deterministic state, simulated
  through grow() itself; pars recorded in physics.js and
  re-certified by tests so the browser never solves at load.
- Ablation evidence: rot costs purse in VII and a growth in
  X/XII; rain saves purse in VIII/X/XI/XII; the slug adds
  growths in XI, changes par in IX (the graze is a tool as well
  as a threat) and is load-bearing in XII. Random growth
  0/0/2/0/0/0 of 300 on VII–XII; greedy fails all six.

## v0.5.0 — M5 PEAK graphics + menu pass (2026-12-30)

The atlas plate gets its showpiece pass. The camera moves in
so the grove fills the frame beside the journal; a dusk sky
dome (deep teal to amber horizon) backs the birch ring; warm
key light, teal rim and higher exposure replace the flat
shade. The surround is a wood now — fern tufts, mushroom
clusters, stones and leaf litter between plinth and trunks —
and every tile carries a stepped inset plate in one of three
moss tones, so the terraces read as authored ground.

- Ochre goes pale cracked straw so the saturated amber of
  nutrient caps owns its note; root knots get bark rings and
  fingers around a bigger amber core; rocks wear moss caps;
  the mother colony and nutrient clusters sit on amber glow
  discs; the thread gains hyphal node beads on every tile.
- Menu: a primary "Begin / Continue the survey" plate button
  naming the next unranked grove, staggered plate entries,
  spore-dot title rule, plate entrance motion. Keyboard
  glyphs in buttons are solid and legible at last.
- No sim changes: pars, budgets and systems untouched; bot
  certification identical. Scorecard and live playtest are
  recorded in the sprint milestone log.

## v1.0.0 — release (2026-12-30)

The atlas is complete: twelve groves, three depth systems
(rot, rain, slugs) awake from grove VII and combined X–XII,
solver-certified pars, and the field-journal plate menu over
the live dusk birchwood. Release-only bump from the playtested
v0.5.0 build — no gameplay, feel or UI changes. Final live
playthrough and visual scorecard recorded in the sprint log.
