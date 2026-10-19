# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behaviors. The starting point is the spike code kept as the seed of the product (decision 0011): `board-core` holds the model, geometry, history, editor and delta; `board-wasm` is the binding; `src/app/` is a React page with an SVG scene and a `BoardController` that relays raw input. Constraints that shape the approach:

- Determinism is a product property (decision 0011, C2): `f64` only, `libm` for transcendental functions, no clock, no random source, no hash iteration. `tests/determinism.rs` bans the tokens in production code.
- The core is synchronous and does no input or output. Anything that waits for the user or the disk lives in the page.
- `History` entries are `Change { before, after }` and `Entry::apply` uses `find_mut`: a record must already exist. `Delta.removed` is always empty. `ShapeKind` is a `Copy` enum read by six sites (`shape_polygon`, `hit`, `owner_of`, `moving_set`, the selection outline, `scene.ts`).
- Replay fixtures hold `Document` JSON and the raw log; new document fields must default so that they stay valid.
- Every scenario is an e2e test on `chromium` and `webkit`; behavior without a browser is tested first with `cargo test` or Vitest (`openspec/config.yaml`).

The owner validated the following before this design: armed tool, id counter in the document, open shape model with a table of definitions, ZIP container, `.ttufx`, refusal of newer files, a padding for created Bases only, `HostAdapter` in this change, images and text in the next one, a strict model / behavior / view separation enforced by crates.

## Goals / Non-Goals

**Goals:**

- A foundation on which each unFIX shape is a new row in a table, each rule reads a role and not a name, and the file format needs no change when images arrive.
- The separation of model, behavior and view enforced by tools (compiler and guard tests), not by convention.
- Everything the user can do in this change is replayable from the log and undoable as specified.

**Non-Goals:**

- Image and SVG import, display, recoloring; text of any kind; resize, rotate, re-parenting by drag; copy and paste; unsaved-changes tracking; persistence of preferences; the desktop shell.
- Removing unreferenced assets at save (no shape references an asset yet).
- Optimizing. The spike margins (decision 0011, C1) are the budget; creation and deletion touch few shapes.

## Decisions

### D1. Layers and crates

```
 VIEW (TypeScript)                BEHAVIOR (Rust)                   MODEL (Rust)
 src/app  scene, toolbar          board-core                        board-model
 src/i18n dictionaries            Editor, gestures, history,        Document, Shape, KindId,
 src/host HostAdapter             rules (non-overlap, placement,    definitions table, AssetRef,
 gateway: relays Input,           parenting, layering), asset       Meta. serde only, no logic
 applies Delta                    store, delta
        |                                |   ^                              ^
        |   Input / Delta / bytes        |   +---- reads / writes ----------+
        +------------------------------->|                                  |
                                         v                                  |
 board-wasm: binding (core + file)    board-file: .ttufx codec  -----------+
                                      (zip, sha2, serde_json)
```

Dependency rules, checked by tests that read the manifests and the sources:

| Crate | May depend on |
|---|---|
| `board-model` | `serde`; `tsify` and `wasm-bindgen` behind the `ts` feature (generated types only) |
| `board-file` | `board-model`, `zip`, `sha2`, `serde_json` |
| `board-core` | `board-model`, `serde`, `libm` |
| `board-wasm` | `board-core`, `board-file`, `board-model`, binding tools |

Consequences: the model carries no behavior, so `Document::members_of` and `owner_of` (they interpret roles) move to `board-core`; `Document::find` stays (a lookup). The file codec cannot reach the editor, and the editor cannot reach the zip library. `board-file` is separate from `board-model` so that the model keeps a dependency list a reader can check in one line.

TypeScript side: the page imports values from `src/core-pkg` only in the gateway (`src/app/board/gateway.ts`, the renamed `controller.ts`, class `BoardGateway`: it relays and applies, it decides nothing; the controller of the architecture is the Rust `Editor`). `scene.ts`, `src/i18n/` and `src/host/` import types only. A Vitest test reads the imports and fails on a violation.

The model never holds interface text: a definition carries a name key, the view translates it (D11). Selection, camera, armed tool and language are session state, outside the document and outside the history, consistent with the `undo-redo` spec.

*Alternatives considered*: modules in one crate with a lint (rejected: nothing stops a `use` from crossing, and the file dependencies would land in the model's crate); putting the codec in `board-model` (rejected: it would add `zip` and `sha2` to the crate that must stay a data definition).

### D2. Open kinds and the table of definitions

`ShapeKind` (enum, `Copy`) becomes `KindId(String)` (a newtype serialized as a plain string, so `"base"` and `"crewBar"` in existing fixtures and files still read). The definitions are a constant table in `board-model`, looked up by key in a linear scan (a handful of entries; no hash map):

```
ShapeDef {
  key        "base" | "crewBar" | "turf"
  name_key   "kind.base" ...            interface text lives in the dictionaries
  role       Container | Member | Free
  primitive  Ellipse | RoundedRect { radius } | Rect
  layer      2 | 5 | 4                  rank from L in unfix/02 (Base outline, bars, Turf)
  default    { w, h }                   kit proportions
  style      { fill, stroke, stroke_width, dash }
}
```

The behavior reads `role` and `primitive` only: hit-testing (Container by outline, Member and Free by surface), footprints (Container and its Members), carrying members (Container), the clamp polygon (primitive). The view draws from `primitive` and `style`; the table is exported once at start (`Board.definitions()`, a generated type) and `scene.ts` loses its `kind` branches. A `kind` without a definition is a data error: a loaded or opened document that has one is refused (D8); `SetTool` with an unknown key is ignored.

The one new kind is the **Turf**: free role, square-cornered rectangle, grey fill and border, layer 4. It is chosen because it differs from the existing kinds on every axis (role, primitive, layer, style); a second horizontal Crew would have been identical to the Crew bar placeholder and proved nothing. The `crewBar` placeholder keeps its key for now (the real Crew types come with the unFIX shapes change).

Shape-specific data (label, Base outline style, avatar count) has no home yet: it needs the text and content changes. The table row and the `Shape` record are the extension points; adding fields with defaults keeps files readable.

*Alternatives considered*: a growing enum with a `def()` method (rejected by the owner in favor of B; it keeps a recompilation for each color and ties file reading to the compiler's list); a table loaded from JSON at run time (rejected: determinism and the guard tests prefer a table compiled in, and nothing needs run-time extension).

### D3. Document additions and ids

`Document` gains, all with serde defaults:

- `next_id: u64` (`nextId`): the counter. A new id is `"{kind}-{n}"` with `n = next_id`, then `next_id += 1`, repeated until the id is not used by any shape; the loop makes a loaded `base-1` safe whatever its counter. The counter is never decremented, so ids are never reused and redo recreates the recorded shape with its recorded id. It is document data and travels in the file.
- `assets: Vec<AssetRef>` with `AssetRef { id, mime, size }`, sorted by id so that the file is repeatable.
- `meta: Meta { created_at, author, title }`, all optional, not serialized in `document.json`: they are written to and read from the manifest (D8), so that no information has two homes.

Bytes of assets are not in `Document` (D9).

### D4. History that can create and remove

An `Entry` holds a list of operations in the order they were applied:

```
Op::Create { shape, index }            index = position in paint order after insertion
Op::Delete { shape, index }            index = position it had before removal
Op::Modify { before, after }           as today
```

Undo applies the operations in reverse order, redo in order. Several deletions in one gesture are performed from the highest index to the lowest, so that every recorded index is valid at the time of its undo (the lowest comes back first). `Entry::between` (used by the drag) produces `Modify` operations and is unchanged in behavior. Undo and redo still run no rule.

The editor reports the effects to the page: removed ids go in `Delta.removed` (computed at `take_delta` as pending ids that no longer exist, so a shape deleted and restored within one delta is not reported removed), and any create, delete, undo or redo that touched the structure sets `order_dirty`. After an undo or redo the selection is filtered to ids that still exist; nothing is added to it.

### D5. Commands and gestures in the core

New and changed inputs, all part of the replay log:

- `Input::SetTool { kind: Option<String>, t }`: arms or disarms the tool. Session state, never a step, like `SetNonOverlap`.
- `KeyDown` Delete or Backspace, idle gesture, non-empty selection: delete the selection and the members of the selected Bases (a member is not deleted twice), selection cleared, one `Entry` of `Delete` operations.
- Escape: with a tool armed and nothing in progress, disarm it. A press already started is canceled so its release creates nothing.
- Pointer with a tool armed: `pointer_down` does not touch the selection. The press is remembered with the armed kind. If the pointer moves 4 screen pixels or more, the gesture is dropped without creating anything and the tool stays armed. If the press is released within the threshold, one shape is created (D6, D7), the tool is disarmed and the new shape becomes the only selection.

`Delta` gains `tool: Option<String>` so that the page marks the pressed palette button; the page never keeps its own copy of the tool. `editor.rs` is split by concern as it grows (lifecycle commands, placement, footprints), without changing its public surface.

The center of a created shape is the document point of the press. Creation is exact at every zoom because it goes through `screen_to_doc` like every other pointer position.

### D6. Placement of a created Base

Only a Container is subject to placement, and only when `settings.non_overlap` is on. Obstacles are the footprints (outline polygon plus member polygons) of every Base in the document. Constants (ours to change): padding 16 document units, at most 16 correction rounds.

1. Start at the click. A position is free when, for every obstacle part, the polygons do not overlap and their gap is at least the padding. The gap between two separated convex polygons is the smallest distance from a vertex of one to an edge of the other; ellipse polygons are inscribed, so a polygon gap of at least the padding guarantees the same or more on the true ellipses.
2. If the position is not free, take the first obstacle (paint order) that blocks it. The direction is from the center of that footprint's bounds to the current center; a zero vector means to the right. Search along that ray: double the step until a free position is found, then bisect between the last blocked and the first free step down to 0.01 unit. The result is free and within 0.01 unit of the nearest free point on that ray.
3. Repeat from step 2 while another obstacle blocks the new position. After 16 rounds, fall back to the right of the union of all footprints at the click's height, plus the padding. The result is deterministic and always terminates.

The existing `geometry` module is extended with the gap function. The clamp used by dragging is untouched, so a drag still stops at exact contact. Undo records the position that was applied, so redo does not run the search again.

*Alternative considered*: reusing `TranslateClamp` (rejected: it solves "how far can this move from a valid position", whereas placement starts from an invalid one and needs a gap, not contact).

### D7. Paint position and membership of a created shape

The index of a new shape is just after the last shape whose layer rank is less than or equal to its own (`0` when none): equal ranks stack in creation order, higher ranks stay in front. A documented document whose order breaks the ranks keeps its order; only insertion is rank-aware.

The parent of a Member is the last Base in paint order whose ellipse polygon contains the center of the new shape (point in convex polygon, as hit-testing does); a Container or a Free shape never gets a parent. Re-parenting by drag is a later change, as the spike's open question says.

### D8. The `.ttufx` file and its codec

Layout of the ZIP, entries in this fixed order:

```
manifest.json    { "format": "ttufx", "formatVersion": 1, "appVersion": "...",
                   "createdAt": "...Z", "modifiedAt": "...Z", "author"?: "...", "title"?: "..." }
document.json    Document without meta: { shapes, settings, nextId, assets }
README.md        generated human description of the format, never read back
assets/<sha256>.<ext>    in ascending id order
```

Rules:

- **Repeatable bytes.** Entry dates are the ZIP epoch (1980-01-01 00:00), the order is fixed, JSON is written by `serde_json` in struct field order with `BTreeMap` where a map exists, and the compression settings are fixed. The time comes from the host as a parameter (`save(now, appVersion)`), because the core reads no clock. The README text is the same for both languages (English). Repeatability holds for one build of the application; a library upgrade may change compressed bytes.
- **Exact numbers.** `serde_json` is used with `float_roundtrip` in production code, not only in tests (decision 0011, C2): a reopened document is equal bit for bit.
- **Compression.** JSON, README and SVG assets are deflated; PNG and JPEG assets are stored.
- **Asset identity.** An asset id is the lowercase hexadecimal SHA-256 of its bytes, so identical content is one asset. On read, the bytes of each declared asset must hash to their id and match their declared size.
- **Versions.** `formatVersion` is an integer. A value greater than 1 is refused as `FileFormatTooNew`; the application version is informative and never decides. Migrations from older versions are added when version 2 exists.
- **Refusal.** The codec returns `OpenError::FileFormatTooNew` or `OpenError::InvalidFile` for: not a ZIP, a missing or unreadable `manifest.json` or `document.json`, an unknown `format`, a shape whose kind has no definition, a declared asset missing or not matching its hash or size. Nothing partial is returned. The editor replaces its document only on success, so a refusal leaves selection, history and camera untouched.
- **Dates.** `createdAt` is set at the first save and then read back from the manifest and kept; `modifiedAt` is the `now` of each save.

`docs/decisions/0012` records the format (alternatives: JSON with base64 images, a custom binary) and the layering.

### D9. Assets in the session

The bytes of assets live in an asset store held by the editor, outside `Document`, so the document stays small across the WASM boundary and in fixtures. `Editor::add_asset(mime, bytes)` hashes, stores once, declares the `AssetRef` in the document (sorted) and returns the id; it is not an undo step and not a replayed input, because no shape uses assets in this change. `seed` and a successful open replace the store. Saving writes every declared asset. The binding exposes `add_asset` and `asset` so that the e2e hook can seed and read assets; the real import gesture and the removal of unreferenced assets come with the first shape that references an asset. The page measures images with the browser decoders and passes sizes as data in inputs, so the core never opens image bytes and replay needs none.

### D10. HostAdapter and the save and open flow

Shell-dependent parts go through the `HostAdapter` and nothing else does:

```ts
interface HostFile { name: string; bytes: Uint8Array }
interface HostAdapter {
  openFile(): Promise<HostFile | null>        // null when the user cancels
  saveFile(file: HostFile): Promise<void>
  locale(): string                            // BCP 47, for the default language
}
```

The adapter moves bytes and names only; it never knows the format. Not through the adapter: pointer and keyboard input (the webview), the clock (`Date`, identical in every shell), text measurement (a webview service, decision 0011, C6).

Flow: the Save button calls `gateway.save()`, which calls `board.save({ now, appVersion })` on the core (the command goes to the Rust controller), receives the bytes, and gives them to `host.saveFile({ name, bytes })`. Open is `host.openFile()` then `board.open(bytes)`, which returns `{ ok: Delta } | { error: 'fileFormatTooNew' | 'invalidFile' }`; the page shows the alert from the code. `now` is `new Date().toISOString()` in the gateway; `appVersion` comes from `package.json` through a Vite constant. A successful open resets the event log of the e2e hook, like `seed`. Open and Save are not part of the replay log: they are not gestures on the document.

The web implementation opens a hidden file input (`accept=".ttufx"`) and saves with a Blob and a download link. It cannot write in place, so every Save downloads a file; the name is kept in the gateway (the opened file's name, else `untitled.ttufx`). The desktop shell will implement native dialogs and in-place writes behind the same interface (decision 0001).

*Alternatives considered*: the core asking the host through a callback (rejected: asynchronous I/O in a synchronous, replayable core); the adapter knowing the format (rejected: the format would then be written twice).

### D11. Interface language

`src/i18n/` holds `en.ts` (which defines the key type) and `fr.ts` typed as `Record<keyof typeof en, string>`, so a missing key is a compile error; a Vitest test checks that no value is empty and that every `name_key` of the definitions exists. The language state is held by the page, defaults from `host.locale()` (a locale starting with `fr` gives French, anything else English) and is switched by a `<select>` whose options are the language names in their own language. The state is not persisted (the shell will own preferences). Lookup falls back to English. The unFIX terms (Base, Crew, Turf) are kept as they are in both dictionaries. Error messages are keyed by the open error codes.

### D12. Page layout and test harness

The toolbar holds, in order: Open, Save, the palette (one pressed-state button per definition, in layer order), the non-overlap switch, and the language select. The alert for a refused file is an element with `role="alert"`, removed on the next successful open.

Harness changes: the e2e hook gains `seedAsset(mime, bytes)` and `readAssets()`; `e2e/helpers` gain `createShape(kind, point)`, `openFile(bytes, name)`, `saveFile()` (download capture) and a `.ttufx` builder and reader based on `fflate` plus Node's `crypto`; locale tests use Playwright's `locale` option, and time-dependent tests use `page.clock`. A new fixture records a session of creation, deletion, undo and redo; the existing fixtures are not regenerated (new document fields have defaults).

## Risks / Trade-offs

- **Size of the change** (about 90 scenarios against 57 for the spike) → work in the order of the tasks, one group per commit, green at the end of each group; the stop rule of the spike applies.
- **WASM size and build time** (`zip`, `sha2`, `serde_json` in the binary; 284 KB today) → measure after the codec lands and record it in decision 0012; if the growth is out of proportion, evaluate deflate-less ZIP for JSON before anything else.
- **`zip` crate on `wasm32-unknown-unknown`** → default features off and a pure Rust deflate; a spike inside task group 8 proves it builds and round-trips before the rest of the codec is written. Fallback: write the small ZIP subset ourselves (stored plus deflate through `miniz_oxide`).
- **Byte repeatability** depends on library versions → repeatability is promised for one build; versions are pinned.
- **WebKit file chooser and download** in Playwright's WebKit behave differently from a real WKWebView → covered for the web adapter only; the packaged-app smoke test (decision 0003) covers the shell adapter later.
- **A cancelled file chooser** may never settle the promise in some browsers → the gateway tolerates a pending open; nothing waits on it.
- **Placement search** assumes the ray eventually leaves the obstacles → bounded rounds and a deterministic fallback.
- **Renaming `controller.ts` and `ShapeKind`** touches every test helper → mechanical, done in the first group so that the rest builds on the final names.

## Migration Plan

No released version exists, so no data migration. Existing parity fixtures stay valid because new `Document` fields default. The Rust workspace gains two crates; the CI Rust job already runs `cargo test --workspace`, the build script is updated to build the same `board-wasm` package. Rollback is the branch: nothing is merged until CI is green.

## Open Questions

- Does `author` and `title` get an editing UI (a document properties dialog)? Written and read back today, never invented; belongs with the settings menu question in `docs/open-questions.md`.
- Should the language be remembered, and the last opened file offered again? Needs the shell's preference store.
- Should Open warn about unsaved changes? Needs dirty tracking; the product stance is "no warnings", to confirm with the owner.
- Should photos lose their EXIF metadata on import? Decided in the images change.
- Is the Turf the right third kind to keep in the product? It is a proof of the model; the unFIX shapes change can replace or keep it.
