# 0022 - The Base is resizable, and its members scale with it

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `base-resize`, 2026-10-23). The owner decided before the design (issue #28): the Base of every type becomes resizable through the generic mechanism, its members follow by default through a third document setting, and the Base non-overlap rule learns the resize. This reverses "the Base, of every type, SHALL NOT be resizable" from `shape-resize`.

## Context

`shape-resize` gave every kind whose definition carries a `resize` part eight handles; the `base` row of `crates/board-model/src/definitions.rs` was the only unFIX kind without one. The kit draws a Base in three sizes and the PRD says that moving or resizing a Base carries its members (`docs/prd.md`, section 3): a Base is the frame of an organization diagram, so its size is the first thing a user adjusts.

`unfix/` establishes only the outline pattern (V8) and the fixed size of the house (V5) of a resized Base (`unfix/02-lire-le-schema.md`); it prescribes no size, no member rule and no minimum. Moving a Base already carries its members as one rigid translation (`Editor::moving_set`), the footprint of a Base is already its outline plus its members (B2, `unfix/17-regles-implicites.md`), and the two document settings follow one pattern (`non_overlap`, `member_non_overlap`).

## Decision 1: the Base opts in through its definition row, with no circle lock

`definitions.rs` gives the `base` row `resize: Some(MIN_SIZE)`, the 40 by 40 constant shared with the Crews, Forums and Turf. Nothing in the page or in the handle code learns the name "base": the handles appear because the definition says so (`shape-definitions`). The primitive stays `Primitive::Ellipse` and `Shape` carries an independent `w` and `h`, so a 616 by 400 Base is the ellipse of that box: there is no circle lock, and the type stays read from the outline pattern (V8). The house keeps its size and its anchor on the bottom of the outline (V5), because the pictogram is placed from the definition and never scaled.

Rejected: a per-type resize table (duplicates data the definition holds) and a special case in `Editor::resizable` (a name-based rule, which `shape-definitions` forbids). Rejected too: a circle lock, which the owner explicitly ruled out — a Base is often wider than tall.

## Decision 2: the member scaling is a pure module with unit tests

`crates/board-core/src/resize.rs` gains, beside `resized`:

```text
Scale::between(start, next)        sx = next.w / start.w, sy = next.h / start.h   (1.0 if a size is 0)
scale_box(before, start, next, s)  x' = next.x + (x - start.x) * sx, w' = w * sx   (same on y)
scale_fixed_center(...)            the scaled center, the size unchanged
scale_member(..., min_w, min_h)    scale_box, the size floored at the minimum, the center kept
```

- Positions are taken relative to the box of the Base **before** the gesture, so a member keeps its place inside the Base.
- An avatar has no `resize` part (`avatars`): it cannot be resized, so it keeps its size and only its center follows. Which rule applies is read from the definition, never from the kind.
- A member that reaches the minimum of its kind stops shrinking and keeps the scaled center. The alternative — stopping the whole Base when any member is at its minimum — is rejected: the Base minimum would then depend on its content and contradict the fixed 40 by 40.
- All arithmetic is `f64` from the snapshot, so the same pointer position always gives the same boxes and a replay is identical. Unit tests pin a uniform and a non-uniform scale, a relative place, an avatar, a floor and a zero-size guard.

## Decision 3: the gesture snapshots the Base and its members and applies them absolutely

`Resizing` keeps the Base snapshot, a `members` snapshot taken at the press, and the member scaling setting read at the press (a mid-gesture change cannot split one gesture into two rules). On every pointer move: the next Base box comes from `resized` on the snapshot, then, when the setting is on, every member box is recomputed from its own snapshot and the Base start/next boxes; when it is off, the members are not touched at all. Nothing is accumulated, so a member never drifts after a pointer excursion. Names, faces, roles, parents and the paint order are untouched: the scaling writes only `x`, `y`, `w`, `h`.

`finish_resize` records one `Entry::between` over the Base and the member snapshots, so the whole gesture is one undo step; `cancel_resize` restores every snapshot and records nothing. A Base with no members is a one-shape gesture, as before. There is no recursion: a container never has a `parent`, so a Base cannot be a member of another Base.

## Decision 4: the footprint clamp is generalized, and computed after the scaling

`geometry.rs` `ResizeClamp` now takes a candidate closure that returns `Vec<Poly>`: a member wraps its one polygon in a vector, a Base returns its outline at the box `resized` gives plus every member box the scaling gives for the same delta (or the members as they are when the setting is off). The exemption rule and the bisection are unchanged (a pair of footprints that already overlap at the start never constrains the gesture; the stop is a bisection to `CLAMP_TOLERANCE`, no sliding).

A **member** keeps its path, gated by `member_non_overlap` as before. A **container** builds the clamp when `non_overlap` is on, whatever `member_non_overlap` says; its own parts (for the exemption) are the Base outline and its members at the press. Because the candidate uses the same arithmetic as the state written, the clamp can never disagree with what is drawn; because it is a function of the pointer delta in document units, contact is exact at every zoom.

Rejected: clamping the outline only and checking the members afterwards. A scaled bar would enter another Base before the outlines meet, which `base-non-overlap` forbids.

## Decision 5: the third setting follows the member resize pattern exactly

`board-model` `Settings` gains `scale_members: bool` with `#[serde(default = "enabled")]`, so `document.json` writes `scaleMembers`, a file without it reads `true`, and the format version stays 1 (additive and defaulted, as `memberNonOverlap` was). `board-core` gains `Input::SetScaleMembers { enabled, t }`, the arm that writes only the setting, and `Delta.scale_members`; no history method is called, so the switch is never an undo step. The page mirrors the two other settings: `UiState.scaleMembers`, `BoardGateway.setScaleMembers`, a `BoardPage` state and a `Toolbar` prop.

The switch is the third `IconButton` with `checked`, `data-testid="scale-members-switch"` and the name `toolbar.scaleMembers` ("Scale members with the Base" / « Mettre les membres à l'échelle de la Base »), placed after the member resize switch. Its two drawings are Lucide 1.55.0 `link` and `unlink` (ISC), as `ui-scale-members-on` and `ui-scale-members-off`, distinct from the four icons of the two other switches.

## Decision 6: shell independence

**None** of this touches the shell: the switch is page UI, the setting is a `document.json` field written and read by the Rust codec, and no `HostAdapter` function, IPC call, dialog, window or menu entry is involved. The web build and Electron behave identically and the desktop smoke keeps working unchanged.

## Decision 7: handles sit on the box of the ellipse

The eight handles are those of the box of the ellipse, exactly as for any other kind, so on a selected Base the left, right, top and bottom handles sit on the outline itself. A press there resizes instead of moving: it is the rule already applied to every resizable shape (the handle wins over the shape), and the Base now simply offers the same affordance. Moving a Base means pressing its outline between the handles. No test is weakened by this: existing tests that dragged a selected Base by the edge midpoint now press the outline between the handles (`e2e/helpers/fixtures.ts` `outlineOf`).

## Values chosen by the editor (not unFIX facts)

A minimum of 40 by 40 document units for every Base type; eight handles on the box of the ellipse with no circle lock; member positions taken relative to the Base box and scaled by the same factors; avatars keeping their size with a scaled center; members floored at the minimum of their kind while their center keeps following; the member scaling on by default and saved in the file; the switch placed after the member resize switch with the `link` and `unlink` pictograms. `unfix/` prescribes none of these.

## Consequences

- `crates/board-model/src/definitions.rs`: the `base` row gains `resize: Some(MIN_SIZE)`; `crates/board-model/src/lib.rs`: the `scale_members` setting.
- `crates/board-core/src/resize.rs`: `Scale`, `scale_box`, `scale_fixed_center`, `scale_member` and their unit tests.
- `crates/board-core/src/geometry.rs`: `ResizeClamp` over several polygons, with two unit tests.
- `crates/board-core/src/editor_resize.rs`: the member snapshots, the scaling, the footprint clamp and the one entry; `editor.rs`, `input.rs`, `delta.rs`: the input, the delta field, the gesture wiring.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/Toolbar.tsx`, `src/i18n/{en,fr}.ts`, `src/app/icons/keys.ts`, `assets/pictos/`: the switch, its names and its two pictograms.
- Tests: `e2e/shape-resize.spec.ts`, `base-non-overlap.spec.ts`, `icon-toolbar.spec.ts`, `document-file.spec.ts`, `undo-redo.spec.ts`, `shape-definitions.spec.ts`, plus Rust unit and black-box tests. No parity fixture was regenerated: no recorded session resizes a Base, and every one replays byte for byte.
- Out of this change: resizing several shapes at once, rotation, a circle lock option, a per-member opt-out, keyboard entry of a size, snapping to the kit's three Base sizes, and any change to how a member is resized on its own.
