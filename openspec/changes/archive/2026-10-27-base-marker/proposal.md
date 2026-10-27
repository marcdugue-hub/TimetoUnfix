# Proposal

## Why

`unfix/17-regles-implicites.md` (B4) draws a Base that belongs to another Base as a small ring containing a house, with its name below, its detail living in a separate Base. The editor has no such shape: a Base shrunk small keeps the drawing of a full Base (its label inside the top, its house astride the bottom of the outline) and keeps behaving as a Base, so it cannot be drawn where B4 puts it — it is hit only through its outline, it owns a footprint that must not touch another Base (B1 and B2), and it contains the shapes drawn on it. Issue #81.

## What Changes

- **A Base under the threshold is a marker.** A Base whose box is under 96 document units on either side SHALL be drawn as a ring (the ellipse outline of its type, with the dash pattern of its type), the house pictogram inside the ring and its name below the ring, on one plain line (B4). Growing it back to 96 on both sides restores the Base drawing. The mode is read from the box: nothing is stored, the format version stays 1, and a copy, a paste, a save and an open keep a marker as they keep a size.
- **The marker has an effective role, not a new kind.** A marker behaves like a member: it is contained by the topmost container under its centre (a Base, a Turf, a Crew or a Forum) and follows it; it is not a container, so a shape dropped on it belongs to the container below; it is not a Base for the non-overlap rule, so it may overlap any Base and adds nothing to any footprint; and it is drawn with the avatars, above the Bases. Growing the Base back restores the Base role. One function of the core decides the three parts and every rule calls it, never a test on the key of a kind.
- **Resizing across the threshold.** A Base that holds a shape SHALL stop at 96 on any side, so that its members are never orphaned by a mode it did not ask for; an empty Base can go under it, down to its minimum of 40 by 40. A marker growing back while the non-overlap rule is on SHALL stop at the threshold when the full Base would overlap another Base; with the rule off nothing stops it.
- **The Base toolbar gains one slot**: **Reduce to marker** for an empty Base that is not a marker (64 by 64 around its centre) and **Enlarge** for a marker (416 by 400 around its centre, subject to the threshold stop). Each is one undo step. The type, fill, icon colour, font and text colour buttons keep working in marker mode, and the fill is drawn inside the ring.
- **No link to a detailed Base in v1**: the name is the only correspondence, and the marker is not clickable beyond selection (`docs/prd.md`).
- **The mode is exposed as one function**, so that the legend change of the same batch reads it.

## Capabilities

### New Capabilities

- `base-marker`: the mode of a Base read from its box, the marker drawing, the effective role and layer it takes, the threshold on a resize and the two commands of its toolbar.

### Modified Capabilities

- `shape-definitions`: a definition carries a marker part (its threshold, the size the button gives and the name below); the drawing of a Base and the role it plays follow the mode.
- `unfix-shapes`: a marker is the same Base kind, of the same type, and its ring keeps the pattern of the type.
- `shape-icons`: the house of a marker sits inside the ring and its name sits below it, instead of the house astride the outline and the label inside the shape.
- `base-non-overlap`: a marker is not a Base for the rule and adds nothing to a footprint.
- `shape-resize`: a Base that holds a shape stops at the threshold, a composition command too, and a marker grows back under the threshold stop.
- `base-toolbar`: the marker slot of the Base toolbar, its two states and the button that hides it.
- `shape-lifecycle`: a marker is not a container for the membership of a created or a dropped shape, and the mode change recomputes the parent.
- `text-box`: the text box of a Base does not apply while it is a marker — no box, no handles, no reset button — and its four numbers are kept for when it is a Base again.
- `undo-redo`: the mode change (the place in the paint order and the parent) belongs to the gesture that crosses the threshold, and the two toolbar commands are one step each.

## Impact

- `crates/board-model/src/definitions.rs`: a `marker` part on `ShapeDef`, present on the four Base rows, and the table tests that follow it.
- `crates/board-core/src/membership.rs`: `is_marker`, `effective_role` and `effective_layer`; `contains`, `contained`, `is_base`, `base_owner`, the footprints and the clamps read them instead of the role of the definition.
- `crates/board-core/src/editor.rs`, `editor_resize.rs`, `editor_lifecycle.rs`, `editor_compose.rs`, `editor_base.rs`: the threshold clamp of a resize and of a composition command, the place of a marker in the paint order (at a mode change and at open), the two commands, and the hit test and text-box paths that must ignore the box of a marker.
- `crates/board-core/src/history.rs`: one operation for a change of place in the paint order, so that undo and redo give the former and the new order back.
- `crates/board-core/src/textbox.rs`, `editor_text_box.rs`: a marker carries no text box.
- `src/app/board/marker.ts` (new, Vitest), `src/app/board/scene.ts`, `src/app/text/spec.ts`, `src/app/board/gateway.ts`, `src/app/BaseToolbar.tsx`, `src/i18n/en.ts` and `fr.ts`, `assets/pictos/` with `src/app/icons/keys.ts` for the two pictograms of the button.
- Nothing shell-dependent: no `HostAdapter` function, no Electron code, no file codec change. The mode is read from the shape in the editor and in the page, and the shell only moves bytes.
- Tests: a new `e2e/base-marker.spec.ts`, additions to `shape-resize`, `base-non-overlap`, `base-toolbar`, `shape-lifecycle`, `text-box`, `undo-redo`, `clipboard` and `document-file`; Rust tests in `definitions.rs`, `membership.rs` and `history.rs`; Vitest for `isMarker` and for the name of a marker. No parity fixture changes: no recorded session draws a marker.
- A decision record in `docs/decisions/` (next free number, 0044 unless a change of the batch takes it first) at apply time.
