# Design

## Context

The generic resize already exists (`crates/board-core/src/resize.rs`, `crates/board-core/src/editor_resize.rs`): one selected shape whose `ShapeDef.resize` is `Some` gets eight handles on its box, the pure function `resized` gives the next box from the pointer delta and the modifiers, `ResizeClamp` stops a member at contact with another Base, `Entry::between` records one step and Escape restores one snapshot. The Base row of `crates/board-model/src/definitions.rs` is the only resizable-by-nature unFIX shape with `resize: None`. Moving a Base already carries its members as one rigid translation (`Editor::moving_set`), and the footprint of a Base is already its outline plus its members (`Editor::footprints`, `TranslateClamp`). The two document settings (`non_overlap`, `member_non_overlap`) are `Settings` fields, written to `document.json` and read with a default, and the third switch of the toolbar follows the same `IconButton` pattern as the two others.

The owner's decisions are in the brief (issue #28). `unfix/` establishes nothing about a resized Base beyond the outline and the house (V5, V8 in `unfix/02-lire-le-schema.md`); the sizes, the member rule and the setting are editor choices where `unfix/` is silent. The PRD already says that resizing a Base carries its members (`docs/prd.md`, section 3), and `docs/open-questions.md` still lists the Base as not resizable and the member rule as open: the apply step updates both.

Constraints: `board-core` stays deterministic and clock-free; only the gateway imports values from `src/core-pkg`; every scenario is a Playwright or Rust test named `<Requirement> › <Scenario>`; text shown to the user goes through `src/i18n/`; one user gesture is one undo step; the file format version does not change.

## Goals / Non-Goals

**Goals:**
- The Base of every type resizes through the existing mechanism, with the same handles and modifiers, minimum 40 by 40, no circle lock.
- A Base resize scales its members from the gesture snapshot, avatars keep their size, no member goes below its minimum.
- A Base resize stops at exact contact with another footprint while the Base non-overlap setting is on, using the footprint after scaling.
- A third document setting, its switch, its two icons and its two names.
- One gesture, one undo step; Escape restores the Base and every member.

**Non-Goals:**
- No resize of several shapes at once, no rotation, no flip, no circle lock option.
- No change to the `HostAdapter`, the Electron shell, the file format version or the palette.
- No per-member opt-out, no keyboard entry of a size, no snapping to the kit's three Base sizes.
- No change to how a member is resized on its own, nor to the two existing settings.

## Decisions

### D1: The Base opts in through its definition row

`definitions.rs` gives the `base` row `resize: Some(MIN_SIZE)` (40 by 40, the constant shared with the Crews, Forums and Turf). Nothing else in the page or in the handle code learns the name "base": the handles appear because the definition says so. The primitive stays `Primitive::Ellipse`; `Shape` already carries an independent `w` and `h`, and `shape_polygon` already draws the ellipse of that box, so a 616 by 400 Base is naturally an ellipse with no circle constraint.

Alternative rejected: a per-type resize table or a special case in `Editor::resizable`. The first duplicates data the definition already holds, the second is exactly the name-based rule that `shape-definitions` forbids.

### D2: The scaling arithmetic is a pure module with unit tests

`crates/board-core/src/resize.rs` gains, beside `resized`:

- `Scale { sx, sy }` built from the start and next Base boxes (`next.w / start.w`, `next.h / start.h`), with `1.0` factors when a size is zero.
- `scale_box(before: Rect, start: Rect, next: Rect, scale: Scale) -> Rect`: the box of a member relative to the Base box, scaled from the origin of the Base (`x' = next.x + (x - start.x) × sx`, `w' = w × sx`, and the same on y).
- `scale_fixed_center(before: Rect, start: Rect, next: Rect, scale: Scale) -> Rect`: the same center, unchanged size, used for a member whose definition has no `resize` part (today the avatar only, 20 by 20).
- `scale_member(before, start, next, scale, min_w, min_h) -> Rect`: the scaled size floored at the member's own minimum, the center at the scaled position. When a member is floored, it stops shrinking but its center keeps following the Base, which is the simplest reading of "a member never goes below its own minimum size" and keeps the gesture continuous. The alternative — stopping the whole Base resize when any member reaches its minimum — is rejected because it would make the Base minimum depend on its content and contradict the fixed 40 by 40 Base minimum.

Which rule applies is read from the definition, never from the kind: `resize.is_none()` means fixed size and center only. All arithmetic is `f64` from the snapshot, so the same pointer position always gives the same boxes and a replay is identical. Unit tests in `resize.rs` pin: a uniform and a non-uniform scale, a member at a relative position, an avatar keeping its size with a scaled center, a member floored at its minimum, and a zero-size guard.

### D3: The gesture snapshots the Base and its members, and applies them absolutely

`Resizing` keeps the Base snapshot and a `members: Vec<Shape>` snapshot taken at the press (the shapes whose `parent` is the Base, from `members_of`). The setting is read at the press and stored in the gesture, so a mid-gesture change cannot split one gesture into two rules. On each pointer move:

1. compute the next Base box with `resized` on the snapshot (unchanged behavior);
2. if the setting is on, compute every member box from its own snapshot and the Base start/next boxes (D2), then write all of them;
3. if the setting is off, the members are not touched at all;
4. mark the Base and every changed member dirty so the delta redraws them; the page refits labels from the box as it already does, and no text is measured for a label (only the Post-it grows).

Position and size are always recomputed from the snapshot, never accumulated, so a member never drifts after a pointer excursion. Names, faces, roles, parents and the paint order are untouched: the scaling writes only `x`, `y`, `w`, `h`.

`finish_resize` records `Entry::between` over the Base snapshot and the member snapshots, so the whole gesture is one step; `cancel_resize` restores all snapshots. A Base with no members is a one-shape gesture, as before. There is no recursion: a container never has a `parent` (`Editor::parent_for` sets one for members only), so a Base cannot be a member of another Base.

### D4: The footprint clamp of a Base resize, generalized from the member clamp

`geometry.rs` `ResizeClamp` is generalized: its candidate closure returns the polygons of the whole footprint (`Vec<Poly>`) instead of one polygon, and the member call site wraps its one polygon in a vector. The exemption rule is unchanged: a pair of footprints that already overlap at the start of the gesture never constrains it, so the user can always get out of an overlap; the rest of the clamping (sampled segment, bisection to `CLAMP_TOLERANCE`, no sliding, exact contact) is untouched.

`editor_resize.rs` builds the clamp at the start of a resize:

- a **member** keeps its existing path, gated by `member_non_overlap` as today;
- a **container** builds the clamp when `non_overlap` is on, whatever `member_non_overlap` says. Its own parts are the Base outline and its members at the press, used only for the pre-existing-overlap exemption; the other Bases' parts are numbered by owner as in the member clamp. The candidate footprint for a delta is the Base ellipse at the box `resized` gives for that delta, plus every member box the scaling of D2 gives for the same delta (or the members as they are when the member scaling is off). It is the same arithmetic as the state actually written, so the clamp can never disagree with what is drawn.

Alternative rejected: clamping the Base outline only and then checking the members after scaling. It would let a scaled bar enter another Base before the outline meets it, which the spec forbids; the footprint must be the post-scaling one.

### D5: The setting follows the `member_non_overlap` pattern exactly

`board-model` `Settings` gains `scale_members: bool` with `#[serde(default = "enabled")]`, next to `member_non_overlap`, so `document.json` writes `scaleMembers` and a file without it reads `true`; `Settings::default` sets it. No format version bump: the field is additive and defaulted, as `memberNonOverlap` was. `board-core` gains `Input::SetScaleMembers { enabled, t }`, the arm in `Editor::handle` that writes only the setting, and `Delta.scale_members`. Not an undo step, because no history method is called and the setting is not part of a recorded `Entry`; it never touches the shapes.

The page mirrors the two existing settings: `UiState.scaleMembers` from the delta, `BoardGateway.setScaleMembers(enabled)`, a `BoardPage` state, and a `Toolbar` prop. The third switch is an `IconButton` with `checked`, `data-testid="scale-members-switch"` and the label `t('toolbar.scaleMembers')`, placed after the member resize switch, before the separator. Its two drawings are `ui-scale-members-on` and `ui-scale-members-off`: Lucide 1.55.0 `link` and `unlink` (ISC), added to `assets/pictos/` with their rows in `assets/pictos/README.md` and their keys in `UI_ICON_KEYS`. They are distinct from the four icons of the other switches.

The third button makes the toolbar wider than the fixed left offset (224 pixels) of the alert of a refused file, which then covered the language control. The alert now follows the toolbar in one flex row at the top left, so that it stays beside it whatever the number of buttons; its content, role and tests are unchanged.

Names: English "Scale members with the Base", French "Mettre les membres à l'échelle de la Base", key `toolbar.scaleMembers` in `src/i18n/en.ts` and `src/i18n/fr.ts`. The tooltip and the accessible name are the same string, as for the other switches.

### D6: Shell-dependent parts

**None.** The switch is page UI, the setting is a `document.json` field written and read by the Rust codec, and no `HostAdapter` function, IPC call, native dialog, window or menu entry is involved. The web build and the desktop shell therefore behave identically, and the existing desktop smoke keeps working on the page it already loads.

### D7: Undo, cancel and the redo stack

The whole gesture is one `Entry` over the Base and its members (D3). Escape restores every snapshot and adds nothing, so the redo stack is kept as it is today. The switch writes no history and does not clear the redo stack, like the two other switches. `Delta.handles` is unchanged: the Base now shows them; the page's handle drawing and hit testing are untouched because they work on the selection outline.

### D8: Tests, fixtures and the recorded sessions

- Rust unit tests (D2, D4) for the arithmetic and for the footprint stop, before the implementation.
- Playwright tests, one per scenario, in `e2e/shape-resize.spec.ts`, `e2e/base-non-overlap.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts` and `e2e/shape-definitions.spec.ts`. Where a Base is dragged in an existing test, the press point moves away from the eight handle points (a handle sits on the middle of each edge of the box, so the leftmost point of the ellipse is the left handle once the Base is selected): selecting a Base now offers handles, and a press on one resizes instead of moving. That is the intended behavior of `shape-resize`, not a test to weaken; the test changes its click point or its assertion.
- Parity fixtures: no existing recorded session resizes a Base, but one that drags a selected Base by a point on its bounding box can now resize it. Such a scenario's recorded outcome changes legitimately. The apply step runs the replay suite, regenerates **only** the scenarios the new behavior actually changes, and explains each in the commit; every other fixture stays byte for byte.

## Risks / Trade-offs

- **Handle versus outline at the edge midpoints**: on a selected Base the left, right, top and bottom handles sit exactly on the outline, so a press there resizes instead of moving. It is the rule already applied to every resizable shape (a corner wins, the handle wins over the shape), and the Base is now drawn with the same affordance. Tests and users press the outline between handles to move; the design keeps the existing hit areas rather than widening the Base's move zone, which would contradict `shape-resize`.
- **Member minimum versus layout**: when a Base shrinks below what its members can take, members floor at 40 by 40 (avatars at their own size) and may leave the Base outline. The owner's rule says a member never goes below its minimum; nothing says the Base stops. The choice is recorded in D2 and the "A member stops at its minimum size" scenario.
- **Scaling with Shift on a corner**: the ratio lock applies to the Base box only; the members follow the factors of that box, so their own ratios follow the same factors (a 2:1 member becomes whatever the Base factors make it). This is the literal reading of "the same factors as the Base box" and is not a separate rule.
- **Pre-existing overlap**: a Base already overlapping another one is exempt from the clamp for the whole gesture, as the two other clamps are. The spec scenario "An overlapping pair can be resized without constraint" pins it.
- **Performance**: a Base resize recomputes one box per member per pointer move and runs the footprint clamp over a few polygons; the shapes of the largest expected documents are counted in dozens, so this stays in the same order as the existing member clamp. No caching is introduced.
- **File compatibility**: writing `scaleMembers` changes the bytes of a saved document, as any new setting does. Saving stays repeatable (the field is written in a fixed order, no clock, no locale), and an old reader that ignores unknown fields still opens the file; the format version stays 1 because the field is additive and defaulted.

## Migration Plan

No migration. A file written before the setting opens with the member scaling on, so its documents keep their shapes and gain the new default; a Base has no size change on open. Rollback is a revert of the change: the extra `scaleMembers` field is ignored by the previous reader, which defaults the setting away, and no shape data is lost.
