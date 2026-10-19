# 0012 - The `.ttufx` file format and the layering of the code

**Status**: Accepted (2026-10-19, change `foundations`), owner go given on 2026-10-19 (task 14.3), who also found the WASM size fine. The owner validated the main choices before the design: the ZIP container, the `.ttufx` extension, the refusal of newer files, strict layers enforced by crates, the `HostAdapter`.

## Context

The core spike (0011) proved the architecture but could not create or delete a shape, had no file, and described a shape by a closed enum. Every later change (the unFIX shapes, text, images, export) stands on the document model, the history and the file. Changing them after the shapes exist costs a migration of every shape, so the change `foundations` set them first.

## Decision 1: four crates, one direction of dependency

```
board-wasm  ->  board-core  ->  board-model
     |                              ^
     +------->  board-file  --------+
```

| Crate | Holds | May depend on |
|---|---|---|
| `board-model` | The document: `Document`, `Shape`, `KindId`, `AssetRef`, `Meta`, and the table of definitions. Data and lookups, no rule. | `serde`; `tsify`, `wasm-bindgen` behind the `ts` feature |
| `board-file` | The `.ttufx` codec: `encode`, `decode`, `asset_id`. | `board-model`, `zip`, `flate2`, `sha2`, `serde`, `serde_json` |
| `board-core` | The editor: gestures, history, rules (non-overlap, placement, membership, layering), asset store, delta. | `board-model`, `serde`, `libm`; `tsify`, `wasm-bindgen` behind `ts` |
| `board-wasm` | The binding, and the glue between the editor and the codec (`file.rs`). | the other crates, `serde`, `tsify`, `wasm-bindgen` |

The compiler enforces the direction. `crates/board-core/tests/layering.rs` reads the manifests and the sources and enforces what the compiler cannot: which external library each layer may name, no math library in the model, no file library in the editor, no editor in the codec. `tests/determinism.rs` covers the source of every crate that is part of a result (model, definitions, file codec, ids, placement, membership).

On the page, only the gateway (`src/app/board/gateway.ts`, class `BoardGateway`, formerly `controller.ts`) imports values from the WASM package; the scene, the dictionaries and the host adapter import types. `src/layering.test.ts` fails on a violation. The controller of the architecture is the Rust `Editor`; the gateway relays input and applies deltas and decides nothing.

Two points where the build deviates from the wording of the design, both to keep the table above true:

- The identity of an asset (SHA-256) is computed by `board_file::asset_id` and handed to `Editor::add_asset(id, mime, bytes)`. The design said the editor hashes; that would have put `sha2` in `board-core`. The codec verifies identity and size at save and at open, so a wrong id cannot reach a file.
- `serde` is allowed in `board-wasm` for the two types that exist only at the boundary (`OpenResult`, `OpenCode`), and `flate2` is named in `board-file` because the pure Rust backend of the compressor must be selected explicitly for `wasm32-unknown-unknown`.

## Decision 2: open shape kinds, a table of definitions

`kind` is a key (`KindId`, a plain string in the file) into a table compiled into `board-model`: key, name key, role (container, member, free), primitive, layer rank, default size, style. The core reads the role and the primitive, never the key; the page draws from the same table (`Board.definitions()`), so a new unFIX shape is a new row. A document with a kind that has no definition is refused at open. The Turf is the third kind, chosen because it differs from the other two on every axis (role, primitive, layer, style).

## Decision 3: the file is a ZIP archive

`manifest.json`, `document.json`, `README.md`, then `assets/<sha256>.<ext>` in ascending id order.

| Option | For | Against | Verdict |
|---|---|---|---|
| ZIP archive (chosen) | Any tool opens it; images stay raw (no base64 growth); a new entry is not a new format version; the container already carries the assets of the images change | A library in the binary | Chosen |
| One JSON file with images in base64 | Simplest to write | Images grow by a third; the whole file is parsed to read any part; not inspectable as files | Rejected |
| Custom binary | Smallest, fastest | Nobody can open it; we own the parser and its bugs for the life of the product | Rejected |

Rules, all tested in `crates/board-file/tests/codec.rs`, `crates/board-wasm/src/file.rs` and `e2e/document-file.spec.ts`:

- **Repeatable bytes.** Entry order, entry dates (the ZIP epoch), permissions, compression method and level are fixed; JSON comes from `serde_json` in struct order; the README is one English text. The time of a save comes from the host (`save(now, appVersion)`), because the core reads no clock. Repeatability holds for one build: a compressor upgrade may change compressed bytes, which is why `zip`, `flate2`, `sha2` and `serde_json` are pinned with `=`.
- **Exact numbers.** `serde_json` runs with `float_roundtrip` in production code: a reopened document is equal bit for bit.
- **Content addressing.** An asset id is the SHA-256 of its bytes; identical content is one asset. On read, the bytes of each declared asset must hash to their id and match their declared size. PNG and JPEG are stored; JSON, README and SVG are deflated.
- **One home per fact.** `meta` (creation time, author, title) lives in the manifest only; `document.json` carries `shapes`, `settings`, `nextId`, `assets`. `createdAt` is set at the first save, kept by every later save, including after an open. Author and title are written back as read and never invented.
- **Versions.** `formatVersion` is an integer, 1 today. A greater value is refused as `FileFormatTooNew`, before anything else is read (a newer layout may differ). The application version is informative. Migrations are written when a version 2 exists.
- **Refusal.** `FileFormatTooNew` or `InvalidFile` for: not a ZIP, a missing or unreadable manifest or document, another `format`, a missing or zero `formatVersion`, a shape of an undefined kind, a declared asset that is missing or does not match its hash or size, a JSON part that expands beyond 256 MB. Nothing partial is returned, and the editor replaces its session only on success, so a refusal leaves the document, history, selection, tool and camera as they were. Entries that nothing declares are ignored.
- **Not in the format yet.** Which shape uses which asset, and the removal of unreferenced assets at save, arrive with the first shape that references one.

`HostAdapter` (`src/host/`) moves bytes and names only: open a file, save a file, report the locale. The web implementation uses a file input and a download (so every Save downloads; the name is kept in the gateway). Pointer and keyboard input, the clock and text measurement are not behind it.

## Decision 4: ids, history and creation

- A counter in the document (`nextId`) issues `"{kind}-{n}"`, skipping any id already used, and never goes down: ids are never reused, redo gives back the same id, replay gives the same ids.
- History entries hold operations (`Create`, `Delete`, `Modify`) applied in reverse for undo and in order for redo, directly, with no rule. A deletion records its shapes from the highest index to the lowest so that every index is valid when its undo runs.
- A created Base, with the non-overlap rule on, is placed beside the footprints it would overlap (padding 16 units, 16 correction rounds, then to the right of everything). The place found is the place recorded.

## Measures

Apple silicon Mac, headless browsers, Rust 1.98.0.

| | Before (0011) | Now |
|---|---|---|
| WASM size | 284 KB (88 KB gzip) | 686 KB (243 KB gzip) |
| WASM size, `wasm-opt -O3` (not wired in) | 203 KB (76 KB gzip) | 528 KB (223 KB gzip) |
| Cold build of the WASM package | 21.8 s | 18.0 s |
| Free drag, p95, Chromium / WebKit | 0.5 / 1 ms | 0.6 / 1 ms |
| Engaged clamp, p95, Chromium / WebKit | 3.5 / 4.0 ms | 3.6 / 4 ms |

- The growth of 402 KB is the codec (`zip`, `flate2`, `sha2`, `serde_json` pretty printing) plus the new rules. A throwaway probe with only the ZIP and hash libraries measured 291 KB (121 KB gzip) on its own. For a desktop application loaded from disk this is not a cost the user sees, so nothing was applied; if it ever matters, the first levers are `wasm-opt`, then a deflate-less ZIP for the JSON parts.
- `zip` 9.0.5 with default features off and `deflate-flate2` builds for `wasm32-unknown-unknown` and round-trips in Node's WebAssembly; `sha2` 0.11.1 matches the known vector.
- A real save of a document of 8 shapes is 1 124 bytes.
- Fluidity is unchanged; no lever was applied.

## Findings worth keeping

- Safari and WKWebView go back in the page history on Backspace, which dropped the whole board. The gateway cancels the default action of Delete and Backspace. Playwright's WebKit showed it ("execution context destroyed").
- Inline `onclick` attributes resolve `URL` to `document.URL`: the web adapter uses event listeners, never inline handlers.
- A fixture recorded before a field joined the document does not hold it; the core reads it with the default, and the Playwright comparison applies the same default, so old fixtures stay valid without being regenerated.

## Risks carried

- The WASM size is 2.4 times that of the spike; accepted by the owner, to watch when text and the other shapes land.
- Saves downloaded by the browser cannot overwrite in place; the desktop shell fixes it behind the same `HostAdapter`.
- Playwright's WebKit is neither WKWebView nor WebKitGTK: the file chooser and the download are covered for the web adapter only; the packaged-app smoke test covers the shell adapter later.
- A language, the last opened file and unsaved-changes tracking are not remembered or tracked; they need the shell's preference store and dirty tracking.
