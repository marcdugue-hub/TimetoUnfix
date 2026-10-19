# Proposal

## Why

The core spike proved the architecture (decision 0011), but the board can only show a document that a test seeds: the user cannot create or delete a shape, cannot save or reopen a document, and the shape model is a closed enum of two placeholder kinds. The unFIX shapes (about twenty kinds: `docs/open-questions.md`, `unfix/02-lire-le-schema.md`), text, images and export all stand on the same ground. Building them on the spike code as it is would bake in the gaps: an undo history that cannot create or remove a record, ids that only exist in seeded documents, a shape kind known by six `match` sites in two languages, and no file format. Doing it first costs one change; doing it after the shapes costs a migration of every shape.

## What Changes

- **Create and delete shapes.** A palette arms a creation tool, a click places one shape of that kind at its default size and disarms the tool; Delete or Backspace removes the selection (a Base takes its members with it). Each is one undo step; arming a tool is not.
- **Deterministic ids.** A counter stored in the document issues every new id, so a replayed session gives the same ids, ids are never reused, and a reopened document carries on from where it stopped.
- **Base placement on creation.** A Base created where it would overlap another Base appears beside it, with a padding. Other shapes may overlap Bases. Dragging keeps its stop-at-contact behavior (the padding applies to creation only).
- **Open shape model.** `kind` becomes a key into a table of definitions (role, primitive, layer rank, default size, style, name key). Core behavior reads the role and the primitive, never the key; the page draws from the same table. One new kind, the Turf, proves it works: it differs from the two existing kinds in role, layer and look.
- **Strict layers.** Model, behavior and view are separated, and the compiler enforces it on the Rust side: `board-model` (data and definitions, no logic), `board-file` (the `.ttufx` codec), `board-core` (editor, gestures, history, rules), `board-wasm` (binding). The page only draws deltas and forwards input; the TypeScript module that relays events is renamed so it is not mistaken for the controller. A guard test fails when a layer imports one it must not.
- **Document file `.ttufx`.** One ZIP file with a `manifest.json` (format version, application version, dates, optional author and title), the document as JSON, a generated `README.md` for humans, and an `assets/` folder for the images and SVG files that a later change will import. Saving is repeatable (same document and same time give the same bytes). A file from a newer format version, or an invalid file, is refused with a message and leaves the open document untouched.
- **`HostAdapter`.** A small interface for what depends on the shell: open a file, save a file, report the locale. The page gives the host bytes and gets bytes back; it never knows the format. The web implementation uses a file input and a download. The Rust core never does input or output: `save` returns bytes, `open` takes bytes and returns a delta or an error code.
- **Interface language.** French and English, chosen from the host locale and switchable in the page. unFIX terms stay in English. The document and the file contain no interface text.
- **Test harness.** Replay fixtures keep working unchanged; one new recorded fixture covers creation, deletion and undo. The e2e hook gains asset seeding and reading.

Not in this change (each is its own later change): image import and display (JPEG, PNG), SVG import and recoloring, text and rich text, resize and rotate, re-parenting a member by dragging, copy and paste, unsaved-changes tracking, remembering the language or the last file, author and title editing, the other unFIX shapes, the desktop shell. The container already carries assets so that the images change adds no format version; deleting unreferenced assets at save arrives with the first shape that references one.

## Capabilities

### New Capabilities

- `shape-lifecycle`: armed-tool creation, membership of a created shape, default paint position, deletion, and id issuing.
- `shape-definitions`: the table that defines every kind (role, primitive, layer, default size, style), the palette it feeds, and the three kinds of this change (Base, Crew bar, Turf).
- `document-file`: the `.ttufx` container, saving and opening through the `HostAdapter`, metadata, repeatable saves, refusal of newer or invalid files, assets carried through.
- `i18n`: French and English interface, locale detection, language switch, no interface text in the document.

### Modified Capabilities

- `undo-redo`: creating and deleting shapes are undo steps; arming a tool and switching language are not.
- `base-non-overlap`: a created Base is placed beside the Bases it would overlap.
- `board-core`: replay covers creation, deletion and the ids they issue.

## Impact

- **Rust**: new crates `board-model` (moved out of `board-core`) and `board-file`; `ShapeKind` enum replaced by a key type; `History` entries can create and remove records; `Delta` fills `removed` and reports the armed tool; new `Input` variants (`SetTool`); `Document` gains `nextId`, `assets` and `meta`. The determinism guard test covers the new modules.
- **WASM binding**: new calls `open`, `save`, `definitions`, asset seeding; generated TypeScript types follow.
- **Page**: `src/app/board/controller.ts` becomes the gateway to the core; new `src/host/` (adapter interface and web implementation) and `src/i18n/`; toolbar with palette, Open, Save, language switch, non-overlap switch; the scene draws from definitions.
- **Dependencies**: Rust `zip`, `sha2`, and `serde_json` in production code (with `float_roundtrip`, for bit-exact reopening); `fflate` as a dev dependency to read and build `.ttufx` files in e2e tests. Versions are pinned when added. WASM size is measured and recorded.
- **Tests**: e2e files for the four new capabilities and extensions of `undo-redo`, `base-non-overlap` and `board-core`; `cargo test` for the codec, history operations, id issuing and placement; Vitest for the dictionaries and the TypeScript layer guard. Existing fixtures stay valid (new document fields have defaults).
- **Docs**: new `docs/decisions/0012` (file format and layering), `AGENTS.md` (layout, new commands), `docs/open-questions.md` (answered: images embedded, one file; new questions), `docs/prd.md` (sequencing).
- **Inputs**: `docs/decisions/0010`, `0011`, `docs/open-questions.md`, `unfix/02-lire-le-schema.md` (V1 to V3, L layering, kit proportions), `unfix/17-regles-implicites.md` (B1 to B3).
