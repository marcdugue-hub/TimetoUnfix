# Open product questions

Seeds for `/openspec-explore`. Decisions already taken are in `docs/decisions/`; product intent in `docs/prd.md`.

## Candidate capabilities (starting split, to refine)

| Capability | Notes |
|---|---|
| Workspace | Infinite canvas, pan and zoom, several Bases on one canvas |
| unFIX shapes | Base, Turf, 7 Crew types, 10 Forum types, people, Captain and Chair markers |
| Containment and layers | Membership by parent-child, default layering by type, manual override; Base non-overlap with footprint, stop at contact, rigid selection (decided, see 0002) |
| Document settings | Menu of document-level options; first option is the Base non-overlap switch, stored in the file |
| Base marker | Small ring with house and name for a Base inside a Base; detail lives in a separate Base |
| Text and titles | Formatted text blocks and titles |
| Post-it | Formatted text, resize, auto-fit text |
| Images | JPG, PNG, SVG import |
| Connectors | Between post-its first; other shapes TBD |
| Undo/redo | One gesture, one step; text edit versus canvas |
| Document | Open, save, autosave, recent files |
| Export | Formats, granularity (selection, frame, whole canvas) |
| Internationalization | fr and en UI, unFIX terms untranslated |
| Desktop shell | Electron or Tauri, packaging, menus, native dialogs |

## To decide in exploration

- Export: SVG and PNG scope, PDF, selection or whole canvas.
- Multi-page documents: in or out of v1.
- Connectors: only between post-its, or between any shapes.
- How Captain and Chair markers are represented and attached to Crews and Forums.
- People avatars (rule H1, `unfix/17-regles-implicites.md`): emoji library only, or also import of photos and any image? Round crop? How does the lead marker (grey disc, double ring) surround a photo? Which emoji set is the default (Fluent Emoji Flat matches the kit; licenses in `assets/README.md`, OpenMoji is share-alike)? Photos in a document file are personal data: embedded in the file, stripped on export, or referenced?
- Document settings: in-app menu or native shell menu (the latter goes through the `HostAdapter`)? (Undo history: answered, a setting is not an undo step, see below.)
- Base marker: linked to its detailed Base by identity or only by name? Does its outline carry the Base type? Navigation by click (later idea).
- Base non-overlap: should contact leave a visible margin? The spike stops at exact contact (0.25 micro-pixel short). See below for what a stopped gesture does.
- Criteria for the parent Base when the rule is disabled (most avatars, then most surface): to test on the prototype.
- Performance target: expected number of shapes per canvas. A baseline exists (10 Bases, 200 shapes, dragging stays at display refresh; the engaged clamp peaks at about one frame, see 0008).
- Accessibility level.
- Success criteria and the time budget for the reference diagram.
- Code license (MIT or Apache-2.0) and when to make the repository public.

## Answered by the spike (`docs/decisions/0008-tldraw-spike-findings.md`)

- Setting changes are not undo steps: verified, and the scenario fails if the write is recorded.
- Stopped gestures: the Base stays at contact, no message, no sliding along the edge; it follows the pointer again as soon as the pointer retreats.
- Members follow a Base resize: each keeps its size and the relative position of its center. This was an assumption of the spike design (the PRD only says the Base "carries" its members) and it is what the running prototype does: to confirm by the owner.
- Layering by type, manual override, overhanging members visible and selectable: work on the engine with the mechanisms of 0008.
- Post-it auto-fit: derived, 8 to 72 px, no flicker.

## New questions from the spike

- Contact tolerance: is touching without overlap acceptable, and with what margin? (Refines the question above.)
- A Base that already overlaps another when the rule is re-enabled: the spike lets a pair that overlaps at the start of a gesture move freely, so the user can always move Bases apart, and re-enabling moves nothing. Should a gesture be blocked instead, or allowed only while it does not worsen the overlap? No scenario covers it.
- A member dragged out of Base A across Base B stops at contact until it is re-parented to B at drop. Acceptable, or should the pointer position decide earlier?
- Placement of pasted or duplicated content that would overlap: created Bases are now placed beside the Bases they overlap (see below); the same rule for paste and duplicate is to specify with those features.
- Keyboard nudge and rotation of a Base are covered by the same mechanism but have no scenario; to specify when the shapes are real.
- Post-it below the minimum font size: clip (spike), scroll, or grow the note?
- Undo skips selection-only steps and redo accepts Ctrl+Y: both are overrides of the engine's defaults, to confirm.
- Persistence stand-in: the spike keeps the document in the browser's local storage so that "reopened" is testable; real open and save go through the `HostAdapter` in a later change.
- Typing within about 100 ms of entering edit mode can be overwritten by the engine's start-up select-all: acceptable, or to guard in the real text shapes?

## Answered by the core spike (`docs/decisions/0011-core-spike-findings.md`)

- Architecture B holds: the Rust core compiled to WASM with a TypeScript page drawing SVG meets the fluidity limit on Chromium and WebKit, and native and WASM results are bit-identical on replayed sessions.
- The Base non-overlap rule, set as a gesture rule (not a store hook), needs none of the three engine workarounds of 0008; undo, selection steps and Ctrl+Y are plain behavior.
- Selection, camera and the setting are not undo steps because they are not records, not because a rule skips them.

## New questions from the core spike

- A Base is hit by its outline only (3 px); its interior reaches members and the canvas. Does it feel right, or should a press inside an empty Base drag it?
- Fluidity limit proposed in the spec (8 ms at p95 per move, median frame within 10 % of idle): keep, or change?
- Rich text on this architecture: TipTap in a DOM overlay placed from core coordinates, and auto-fit through the core's text measurement callback (cheap: 1 us across the boundary; DOM layout costs 0.1 to 1 ms per fit). To prove in the first change that has post-its.
- Clamp compute margin (about 2x after the adaptive bisection): which lever next (reuse of the last separating axis, coarser polygons far from contact, WASM SIMD)?
- Delta size for a Base with hundreds of members, and whether to batch one call per animation frame.
- Safari pinch (gesture events) and WASM in WKWebView and WebKitGTK: covered by the packaged-app smoke test of the shell.
- Keep the spike core as the seed of the scaffold, or discard it (design D11 of `core-spike`).

## Answered by foundations (`docs/decisions/0012-file-format-and-layering.md`)

- Document format: one ZIP archive, extension `.ttufx`, with a manifest (format version, application version, dates, optional author and title), `document.json`, a generated README and an `assets/` folder; a version greater than the one known is refused. Saves are repeatable.
- Images in files: embedded in the one file, stored once each under the SHA-256 of their content. Photos are therefore in the file; whether they are stripped on export belongs to the export change.
- Created Bases are placed beside the Bases they would overlap, with a padding of 16 document units, pushed along the line from the center of the overlapped footprint to the click; other shapes may overlap a Base; dragging still stops at exact contact.
- Creation: a palette arms a tool, one click places one shape at the default size of its kind and disarms the tool; Delete and Backspace delete the selection without confirmation; each is one undo step, arming is not.
- Shape ids come from a counter stored in the document; a reopened document carries on from it.
- Interface language: French or English from the host locale, switchable, not remembered; unFIX terms stay in English.

## Answered after foundations (owner, 2026-10-19)

- WASM size (686 KB, 243 KB gzip): fine for the product.
- The Turf stays as the third kind.
- EXIF metadata of photos: removed on import. Whether to make it a choice is a preference, see `docs/ux-optimisations.md`.
- Open warns about unsaved changes: no. Open should open a new window, so the current document is never replaced and no warning is needed (shell work, see `docs/ux-optimisations.md`).
- The language is remembered in the document (later, see `docs/ux-optimisations.md`).
- Author and title are edited in the document properties (later, see `docs/ux-optimisations.md`).
- Browser saves cannot overwrite in place; the desktop shell fixes it behind the same `HostAdapter`.

## Still open from foundations

- A created Base cannot settle when it lands between two Bases that are too close for it: see the placement rule in `docs/ux-optimisations.md`, which replaces the fallback.
