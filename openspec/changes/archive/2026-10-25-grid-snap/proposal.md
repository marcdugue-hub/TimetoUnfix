# Proposal

## Why

The board is an infinite grey page with no visual reference: nothing helps the user line up a Crew bar, a Turf or a Base with its neighbours, and every position is free to the fraction of a document unit. A dot grid and a magnetic snap give that reference without imposing it, since both stay off unless the user asks for them. Issue #49.

## What Changes

- **A dot grid behind every shape.** Dots only, spaced 20 document units, on a layer below the shapes so that a Crew, a Turf, a Post-it or a filled Base always covers them, while the dots show through a Base with no fill. A dot is a light grey disc about 1.2 screen pixels in radius whatever the zoom, and the dots follow the camera on pan and zoom. When the dots would be closer than 8 screen pixels they are not drawn, so zooming out does not produce noise. One pattern draws them all: no DOM node per dot.
- **A magnet that snaps gestures to the grid.** Always to the nearest grid point, with no distance threshold. A move snaps the top-left corner of the bounding box of the moved set (one shape, a selection, a group, a Base with its members) and moves the whole set by the same offset. A resize snaps the edge or edges being dragged; Alt, and Shift on a corner, never snap. A creation snaps the top-left corner of the new shape. Paste, duplicate, the composition commands and keyboard nudges do not snap. Every snap is computed from the unsnapped pointer position of the move, never accumulated, so a shape follows the pointer in steps and never drifts. The minimum sizes and the Base footprint rules are applied after the snap and win over it, as the Base non-overlap clamp does.
- **Two document settings, `grid` and `snap`, both off by default and independent.** Each is written in `document.json` and read back, so an older file opens with both off and the format version stays 1. Each has an icon switch in the top toolbar next to the rule switches, with its own on/off drawing, accessible name and tooltip in French and English, test hooks `grid-toggle` and `snap-toggle`, no undo step, and the same undo and persistence behaviour as the existing switches.
- **One gesture stays one undo step**, snapped or not, and the two switches are not undo steps.

## Capabilities

### New Capabilities

- `grid-snap`: the dot grid, its spacing, size, colour and visibility rules, the two settings and their independence, and the nearest-point magnet with its no-threshold and no-accumulation rules and the gestures that never snap.

### Modified Capabilities

- `board-interaction`: a move with the magnet on snaps the top-left of the bounding box of the moved set, and the whole set keeps one offset.
- `shape-resize`: the dragged edges snap to the grid, the opposite edges stay, Alt and Shift-on-a-corner do not snap, and the minimum size wins over the magnet.
- `shape-lifecycle`: a shape created from the palette has its top-left corner on the grid when the magnet is on.
- `base-non-overlap`: the non-overlap clamp wins over the magnet for a move, a created Base and a resized Base.
- `document-file`: the two new settings travel in `document.json`, off by default; a file that does not hold them opens with both off.
- `icon-toolbar`: two new icon switches in the top toolbar, with their own names and on/off drawings.
- `undo-redo`: a snapped gesture is one undo step, and the grid and snap switches are not undo steps.

## Impact

- `crates/board-model/src/lib.rs`: `Settings.grid` and `Settings.snap`, two booleans written in `document.json` and defaulting to false.
- `crates/board-core/src/` : a new pure module for the grid constant and the snap arithmetic, unit-tested with `cargo test`; the move, resize and creation gestures read the `snap` setting; `Input::SetGrid` and `Input::SetSnap`, and `Delta.grid` / `Delta.snap`.
- `src/app/board/scene.ts`: one grid layer (a single rectangle filled by one pattern) below the camera group and therefore below every shape.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/Toolbar.tsx`: the two session fields, their switches and their icon pairs.
- `src/app/icons/`: two new on/off icon pairs; `assets/pictos/` and its README gain the four open-license pictograms.
- `src/i18n/en.ts`, `src/i18n/fr.ts`: the names of the two switches.
- Tests: a new `e2e/grid-snap.spec.ts`, and extensions of `e2e/board-interaction.spec.ts`, `e2e/shape-resize.spec.ts`, `e2e/shape-lifecycle.spec.ts`, `e2e/base-non-overlap.spec.ts`, `e2e/document-file.spec.ts`, `e2e/icon-toolbar.spec.ts` and `e2e/undo-redo.spec.ts`, plus Rust tests for the model, the snap arithmetic and the gestures.
- Parity fixtures: no recorded session touches the two new switches and both default to off, so the committed fixtures keep their document once the replay helper fills the two defaults; nothing is regenerated.
- No change to the `HostAdapter`, the Electron shell or the file format version (1), and no unFIX rule: the grid is an editor aid, not a statement of the model (`unfix/02-lire-le-schema.md`, `unfix/17-regles-implicites.md`).
