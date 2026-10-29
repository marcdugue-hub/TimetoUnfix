# Proposal

## Why

The unFIX cards annotate a team with a circle of dots and two arrows that say how long the team lives and how often its members change: Steady, Dynamic, Mission and Liquid Team (cards 111 to 114, section 3 of `unfix/07-annotations-du-schema.md`, card texts in `unfix/cartes/README.md`). The norm lists them as cards that are not drawn on the diagram (A6 in `unfix/02-lire-le-schema.md`), but the owner wants them as small stamps next to a team, as the editor already does for the Investment Horizon stars and the lifecycle badges. The editor has no such stamp. Issue #84.

## What Changes

- **Four kinds, one tile.** The four options are four rows of the table of definitions: `teamSteady`, `teamDynamic`, `teamMission` and `teamLiquid`. One tile joins the **Annotations** group, after the lifecycle badge, and creates a **Steady Team**. The names come from the cards: "Steady Team", "Dynamic Team", "Mission Team", "Liquid Team", and in French "Équipe stable", "Équipe dynamique", "Équipe à mission", "Équipe fluide" (the French set is "Compositions d'équipe").
- **A fixed drawing read from two axes.** A circle, **plain** (members rarely change) or **dashed** (members change often), a few **black dots** inside (the members), and two **arrows**, one on each side of the circle, **long** (long-lived team) or **short** (short-lived team): Steady is plain and long, Dynamic dashed and long, Mission plain and short, Liquid dashed and short. It is drawn from vector primitives of the table, not from an image of the cards, and it carries no text.
- **A team toolbar** (the pattern of the star toolbar: above the shape, 12 screen pixels of gap, kept inside the board) holds four type buttons, each showing the drawing of its kind, that change the kind **in place** (same id, position, size, parent): one undo step.
- **Small, two to one, free.** A team stamp is created at 56 by 28 document units, resizes **keeping its two to one ratio** (minimum 32 by 16), sits in the layer of the avatars, the stars and the badges, and is **contained like an avatar** by the topmost container under its center (a stamp dropped on a Crew follows it), placed freely, several allowed. It adds nothing to the footprint of a Base.
- **Copy, paste, duplicate, save and open keep everything.** The kind key is the only thing written: no new field, the format version stays 1.
- **Names in both languages**, the toolbar included.
- **No new pictogram.** The tile and the four buttons draw the same figure as the board.

## Capabilities

### New Capabilities

- `teaming-options`: the four kinds and their drawing, the Annotations tile, the toolbar and its in-place type change, the two to one resize, the containment and free placement, the footprint rule, copy and paste, undo and redo.

### Modified Capabilities

- `shape-definitions`: 41 kinds, 28 in the palette; four team rows (contained, contain nothing, box kept at two to one, no footprint); the drawing and the default size of a team stamp; the ratio of the box is no longer always a square.
- `unfix-shapes`: the layer rank of the team stamps is the one of the avatars, the stars and the badges (80).
- `icon-toolbar`: the Annotations group holds three tiles (28 tiles), and the Steady Team tile shows the drawing of its kind.
- `shape-lifecycle`: a team stamp takes its place in the paint order, its parent at creation and at the end of a move.
- `i18n`: the names of the four kinds and of the team toolbar in fr and en; the kind names that are not tied to a family term.
- `document-file`: the team stamps travel in the file as kind keys only.

## Impact

- `crates/board-model/src/definitions.rs`: four team rows, a `Team` primitive (dashed or plain boundary, long or short arrows), the `keep_square` flag of the resize part generalized to a ratio, and the table tests that count 41 kinds.
- `crates/board-core`: the ratio clamp in `resize.rs` and `editor_resize.rs`, the size commands of `compose.rs` that leave a team stamp as they leave a star, the command that changes the kind in place (`editor_base.rs` pattern), and the star session and command that must stay apart from the team family.
- `crates/board-wasm`: the new input and its type; `src/core-pkg` is regenerated, not committed.
- `src/app/board/figure.ts`, `scene.ts` (the circle, the dots, the arrows), `src/app/paletteGroups.ts` and `Palette.tsx` (a third tile), a new `src/app/TeamToolbar.tsx`, `src/app/board/gateway.ts` (one command, one session), `src/i18n/en.ts` and `fr.ts`.
- Nothing shell-dependent: no `HostAdapter` function, no Electron code, no codec change. The shell only moves bytes.
- Tests: a new `e2e/teaming-options.spec.ts` and additions to `shape-definitions`, `unfix-shapes`, `icon-toolbar`, `shape-lifecycle`, `i18n` and `document-file`; Rust tests in `definitions.rs`, `resize.rs`, `membership.rs`; Vitest for `paletteGroups` and the figure geometry. No parity fixture changes expected: no recorded session draws a team stamp.
- A decision record in `docs/decisions/` (next free number) and its row in `docs/decisions/README.md` at apply time.
- Depends on the merged `lifecycle-badges` (same group, same toolbar pattern, same flags).
