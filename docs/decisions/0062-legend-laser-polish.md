# 0062 — The legend shows one Crew square and a wide Forum rim, the laser is 20 % more transparent

- **Date**: 2026-11-06
- **Status**: Accepted (owner's brief of issue #131, decisions of 2026-11-04)
- **Change**: `legend-laser-polish` (issue #131)
- **Builds on** the legend (`legend`, `shape-icons`) and the laser pointer (decision of the change
  `new-document-laser`, design D6 and D7)

## Context

The automatic legend drew each Crew type with the proportions of its default size (a flat bar, a
tall bar, a block that even became a disc), so the orientation of the Crew on the board was
repeated in the legend, and the pastel rim of a Forum was 1.2 pixels of color beyond the black
line, barely visible. The laser trail was stroked piece by piece at their own alpha, so the
translucent paints added up at every joint and at every crossing.

## Decisions

1. **A Crew miniature is one rounded square, chosen by the legend heading.** `miniature()` draws a
   definition whose `legendHeading` is `crew` in the full 24 by 24 cell, from a copy of its
   definition whose primitive is a `roundedRect` of radius 6 (25 % of the side, the radius of the
   Crew bars), at scale 1, so with the thick outline of V3 (`unfix/02-lire-le-schema.md`) and the
   fill of its type (V2). Read from the heading, never from the key, so a future Crew type follows
   for free; the model, the rows and the Rust `legend.rs` do not change. Rejected: a `legend`
   property in the table of definitions (data in the model for a look, and Rust parity risk), and a
   disc (round is the Capability block's reading on the board).
2. **The Forum miniature rim is 8 screen pixels.** `figure()` takes a final optional
   `{ rim?: number }`, the stroke width of the rim in screen pixels; absent, `RIM_WIDTH * scale` as
   before, so the board and the palette tiles are unchanged. The legend passes
   `LEGEND_RIM_WIDTH = 8`. Measure: with the black line at 0.6 x 2 = 1.2 pixels, the band that
   shows beyond it is (8 - 1.2) / 2 = 3.4 pixels, against 1.2 before and 2 for a Forum on the
   board. The spec's minimum is a band of 3 pixels, so the test asserts
   `rim stroke-width - line stroke-width >= 6` (3 x 2). Looked at in a screenshot at 100 % zoom:
   the four rims (`#c3fdbb`, `#fdedbb`, `#bbe4fd`, `#fdbbec`) read against the white card, the pale
   `#fdedbb` the least, and the number was kept.
3. **The laser opacities are the former ones times `LASER_OPACITY = 0.8`.** Dot 0.8 (it was 1),
   aura 0.28 (0.35), rings starting at 0.72 (0.9), trail composited at 0.8. The resting dot needs
   no case: the dot is drawn every frame at the constant. The rings are included because the brief
   asks for the laser as a whole; their scenario is separate and easy to drop.
4. **The trail goes through a scratch canvas.** One canvas the size of the overlay (resized with
   it) receives the pieces from the oldest to the newest; each piece erases its footprint
   (`destination-out`) and then paints itself (`source-over`, its age alpha, its width, round caps
   and joins), so a pixel holds the alpha of the newest piece that covers it. The scratch canvas is
   then drawn once on the overlay at `TRAIL_OPACITY`. Rejected: one path with one stroke (a single
   alpha and width, so no taper and no fade), a gradient along the path (wrong as soon as the
   movement bends), a constant alpha (the trail would end abruptly).
5. **The hook says what was drawn, never a pixel.** `window.__e2e.laser()` gains `dotOpacity`,
   `auraOpacity`, `trailOpacity`, `trailGroups` and `ringOpacity`, set by `draw()` from the
   constants it draws with, absent before the first frame (and while the mode is off, so the shape
   `{ on, trailPoints, rings }` is unchanged). The crossing scenario reads the overlay canvas
   (`getImageData`) with one piece per segment, a tolerance of 2 alpha levels out of 255, and was
   run five times: it is stable.

## Consequences

- Nothing reaches the core, the document, the file or the history; no format change.
- The legend Crew miniatures lose the orientation of their Crew; only the fill tells the types
  apart.
- The trail costs two strokes per piece and a second bitmap of the board area, freed with the mode.
