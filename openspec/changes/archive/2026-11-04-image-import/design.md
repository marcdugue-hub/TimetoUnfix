# Design

## Context

- The document already carries assets: `Document.assets` (`AssetRef { id, mime, size }`, sorted by id), the bytes live in the editor outside the document (`Editor::add_asset`, `asset`, `assets`), the codec writes them under `assets/<sha256>.<ext>` and checks identity and size at open (`board-file`), and `board-wasm/file.rs` hashes (`add_asset_bytes`). No shape uses one yet: `document-file` says that "which assets a shape uses, and the removal of assets that no shape uses, belong to the change that adds the first shape that uses one". This is that change (decision 0012: the Rust codec owns the archive, the page only moves bytes).
- The table of definitions (`crates/board-model/src/definitions.rs`) is the only place that knows the kinds; rules read the properties of a definition, never a key (decision 0028). The stars, the lifecycle badge and the team stamps are the model of a contained shape that contains nothing and keeps a ratio (`ResizeSpec.keep_ratio`, a fixed number per kind); the Post-it is rank 100, the avatars and annotations rank 80, the legend is the model of a kind added with data properties (`legend_heading`, `layout`, `unique`) and a hidden palette entry.
- Containment (`nested-containment`): the parent of a shape is the topmost container drawn below it whose outline contains its center; a move, a delete and a copy walk the closure.
- The top bar is built from the ordered list `FILE_COMMANDS` (`src/app/topBar.ts`), which `icon-toolbar` already says takes "Import image, Export" after Properties. The File group maps ids to actions in `Toolbar.tsx`.
- `HostAdapter` (`src/host/index.ts`) is the only seam to the shell; the desktop preload exposes exactly its functions as `window.ttufx` and every IPC handler checks its sender and arguments (decision 0018). The page holds names, bytes and opaque references, never a path. The Content Security Policy is `img-src 'self'` (`electron/csp.ts`), so a `blob:` picture cannot load today.
- The core has no file library, no clock and no random source (`layering.rs`); it hashes nothing (the glue in `board-wasm/file.rs` does), and `Input` carries the viewport size when a command depends on the center of the view (`ShowLegend`).

## Goals / Non-Goals

**Goals:**
- Put a JPEG, a PNG or an SVG on the board from a button or a drop, as one undoable step, as a shape that references an asset stored once in the file.
- Make a file from anywhere safe to hold and to display: size limit, no metadata, a sanitized SVG drawn as a picture.
- Build the pieces as small reusable functions, because `unfix-cards` (a later change of this batch) adds cards, which are images with a banner.

**Non-Goals:**
- No export feature, no menu entry and no keyboard shortcut for Import image, no paste of an image from the system clipboard, no GIF or WebP, no crop, no alternative text, no rotation of an image, no link to the original file, no "replace the image" command.
- No preference to keep the metadata (decided: always stripped).
- No unFIX rule or warning: an image is a free picture (`openspec/config.yaml`, "the user is free to do anything"). It carries no unFIX semantics, so nothing in this change cites `unfix/`.
- No limit on the pixel dimensions beyond the 20 MiB of the file. A picture that the browser cannot decode is refused (D5); a very large but valid picture is the browser's to decode.

## Decisions

### D1. One kind `image`, one optional field `asset`

A row `image` in the table: `Family::Note`, `in_palette: false`, `Primitive::Rect`, `layer: 90` (below the Post-it at 100, above the avatars and annotations at 80), `contains: false`, `contained: true`, `hit: Surface`, `footprint: false`, no text, no pictogram, no shadow, not rotatable, resizable. The table goes from 42 to 43 kinds, 15 hidden. A shape gets `asset: Option<String>` (`#[serde(default, skip_serializing_if = "Option::is_none")]`, `tsify(optional)`): the lowercase SHA-256 of the stored bytes, written only when set, so a document without an image is written exactly as before and the format version stays 1.

A definition gains `image: Option<ImageSpec>` with `ImageSpec { max_side: 400.0, cascade: 24.0 }` (the numbers of the brief are data of the table, not constants of the rules), and `ResizeSpec` gains `keep_own_ratio: bool`. Only the `image` row sets them. Alternatives: reuse `keep_ratio: Some(r)` with a ratio stored per shape (rejected: `keep_ratio` is a property of the kind, and a per-shape number would be a second home for the ratio); a `Shape.ratio` field (rejected: the ratio is `w / h` at the start of the gesture, so nothing needs storing).

### D2. Where the work is done: bytes in, validated asset out, in Rust

The page moves bytes; Rust decides. A new pure module `crates/board-file/src/image.rs` exposes `prepare(bytes: &[u8]) -> Result<Prepared, ImageError>` with `Prepared { mime, bytes, width, height }` and `ImageError { TooLarge, Unsupported, Unsafe }`. It sniffs the content (the first bytes, never the extension or the media type the host gives), checks the structure, strips, sanitizes and reads the natural size. `board-wasm` wraps it as `prepare_image(bytes)`: it runs `prepare`, hashes the result (`asset_id`), calls `Editor::add_asset` and answers `{ assetId, mime, width, height }` or the reason. The core still hashes and parses nothing. `board-file` is already the crate that may use `zip`, `sha2` and `serde_json`; the editor cannot reach it (`layering.rs`).

- **Size limit**: `MAX_BYTES = 20 * 1024 * 1024` (20 MiB, 20 971 520). The brief says "20 MB"; the binary megabyte is the simplest reading and the one a file manager shows on most systems. Checked in `prepare` (first, before any parsing) and in the hosts (D6), so a huge file is never read into the page when it can be avoided.
- **PNG**: the 8-byte signature, `IHDR` first with 13 bytes and non-zero width and height, chunks walked by length, `IEND` last. Dropped: `tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME`. Kept: everything else (`IHDR`, `PLTE`, `IDAT`, `iCCP`, `gAMA`, `cHRM`, `sRGB`, `pHYs`, `acTL`, `fcTL`, `fdAT`, `tRNS`, `IEND`...), so the pixels and the color information are untouched. CRCs are copied, not recomputed.
- **JPEG**: `SOI`, then segments up to `SOS`; `SOFn` gives the size; the entropy-coded data are copied untouched up to `EOI`. Dropped: `APP1` (Exif, XMP), `APP3` to `APP13` (including Photoshop IPTC), `APP15`, and `COM`. Kept: `APP0` (JFIF), `APP2` (the ICC color profile: removing it changes the colors, it is not personal data), `APP14` (the Adobe color transform: needed to decode CMYK and YCCK), and every segment that decoding needs (`DQT`, `DHT`, `SOFn`, `SOS`, `DRI`, `RSTn`). A file with no droppable segment is returned identical.
- **SVG**: see D3.
- **Natural size**: PNG `IHDR`, JPEG `SOFn`, SVG from the root `width` and `height` (a number, `px`, or an absolute unit converted at 96 per inch: `pt`, `pc`, `in`, `cm`, `mm`; a percentage or `em` is ignored) and then `viewBox`, and 300 by 150 when it has neither (the size a browser gives an SVG without intrinsic size). Recorded here because the brief does not say.
- **Identity**: the SHA-256 of the stripped or sanitized bytes, so a JPEG with and without Exif is one asset (a visible benefit: no duplicate of a photo that only differs by its metadata).

### D3. SVG: a sanitizer in Rust, then displayed as a picture

`prepare` parses the SVG with `quick-xml` (pure Rust, builds for `wasm32-unknown-unknown`; added to `board-file` with an exact version like `sha2` and `zip`) and writes a new document. If `quick-xml` fails to build for wasm or grows the module too much, a small hand-written tokenizer is the fallback; the behavior of the spec does not depend on the choice. This is a technical choice for the owner to review (it adds one dependency).

Rules of the spec, as an algorithm:
1. **Refused** (`Unsafe`): a `<!DOCTYPE` with an `ENTITY`, a document that is not well-formed XML (that one is `Unsupported`, since it cannot be read), a `style` element or `style` attribute whose text contains `@import`, `expression(`, `javascript:`, a backslash (a CSS escape can hide any of them) or a `url(` whose argument does not start with `#`.
2. **Removed with their content**: `script`, `foreignObject`, `iframe`, `object`, `embed`, `audio`, `video`, `canvas`, `a`, `metadata`, every element outside the SVG namespace (Inkscape's `sodipodi:namedview` and the like) and every SVG element not in the list of drawing elements.
3. **Removed attributes**: every `on*`; every attribute in a namespace other than SVG, `xlink` and `xml`; `href` and `xlink:href` unless the value is `#id` or a `data:image/(png|jpeg|gif|webp);base64,` URL; every value that contains `javascript:`.
4. An element whose only reference was removed (`use`, `image`) is removed.
5. Comments and processing instructions are dropped. The output is the serialization of what was kept, with an `xmlns` on the root.

The drawing is the safety net, not the only defense: the page draws an SVG as the `href` of an SVG `<image>` (or an `<img>`) from a **blob URL** created from the stored bytes, so no script runs and no resource loads whatever the sanitizer missed, and the markup is never inlined in the page. The test that no script runs uses a script that would set a flag on `window`.

### D4. Placement: three small functions in the core and one input

- `fit_longer_side(w, h, max) -> (w, h)` (pure, in `placement.rs`): reduces so the longer side is `max`, keeps the ratio, never enlarges, never goes below 1.
- `Editor::place_images(items, anchor, layout, select) -> Delta` where `items` is a list of `{ asset, w, h }` (natural size), `anchor` is the document point of the first image's center, and `layout` is `Cascade { step }` (item `i` is centered `i * step` right and below the anchor) or `Grid { columns, gap }` (items in rows, the grid centered on the anchor; one caller only in the future, covered by `cargo test`). It creates the shapes in the paint order after the shapes of rank 90 or lower, gives each its parent by the rule of `nested-containment`, selects them when asked, and records **one** history entry (a `Create` batch, the same as a paste).
- `Input::PlaceImages { width, height, at, images, t }` (`width` and `height` are the viewport in screen pixels as for `ShowLegend`; `at` is an optional screen point: absent means the center of the view, present means the pointer of a drop). The layout is `Cascade` with the `cascade` of the definition. It travels in the log like every input; the core ignores an item whose asset the session does not hold, so a replay of a log that does not carry the bytes places nothing instead of a broken image.

The asset enters the session before, through `prepare_image`; adding it is not an undo step and not an input (as `add_asset` is today). An undone import leaves the asset in the session (a redo or a paste may need it) and the save drops it (D7).

A drop places the first image **on the pointer**, not on the center of the view: the brief says only that a drop "imports them too", and the pointer is the natural anchor of a drop with the same function. If the owner prefers the center, `at` is left absent: a one-line change.

### D5. The page: the gateway orchestrates, the drawing is one function

`BoardGateway.importImageFiles(files: HostImage[], at?: ScreenPoint)` is the only entry (button and drop share it): for each file with bytes it calls `prepare_image`; a refusal is collected with the file name; for each prepared image the browser **decodes the picture** once (`createImageBitmap` or `Image.decode()` on a blob URL) so that a file whose structure passes `prepare` but whose pixels are damaged is refused as unreadable instead of drawn as a broken image; then one `PlaceImages` input places the good ones. The alert shows one line per refused file, in the language of the interface, under the existing alert mechanism of the File group (`file-alert`); it goes away when a later import or open succeeds.

Drawing: one function `drawImage(shape, url, options?)` in `src/app/board/figure.ts` returns the SVG node (an `<image>` filling the box, `preserveAspectRatio="none"` since the box already has the ratio). `options.strip` is a hook that this change leaves `undefined` and that `unfix-cards` will fill (a banner under the picture). The blob URL comes from a cache in the gateway keyed by asset id (`imageUrl(assetId)`), revoked when the document is replaced; `scene.ts` and `figure.ts` receive a URL string and import types only (`src/layering.test.ts`). The future export draws a board with the same `drawImage`, from the same URLs or from data URLs, so no second drawing exists.

### D6. HostAdapter: one new function, `openImages()`

```ts
interface HostImage { name: string; bytes: Uint8Array | null; reason?: 'tooLarge' | 'unreadable' }
openImages(): Promise<HostImage[] | null>   // null: canceled
```

- **Web**: a hidden `<input type="file" accept="image/jpeg,image/png,image/svg+xml,.jpg,.jpeg,.png,.svg" multiple>` clicked by the button; a file whose `size` is over the limit is answered with `bytes: null, reason: 'tooLarge'` without reading it.
- **Desktop**: preload entry `openImages`, IPC channel with the usual checks (sender is the main frame of `app://ttufx/`, no argument). The main process shows `dialog.showOpenDialog(window, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'svg'] }] })`, then for each path `stat` (over 20 MiB: `bytes: null, reason: 'tooLarge'`, no read) and `readFile` (an error: `reason: 'unreadable'`), and answers names and bytes only. The page never sees a path (decision 0018). The limit is duplicated in `electron/` (the shell cannot import `src/`), and a unit test pins the three copies (Rust, page, shell) to the same literal 20 971 520. The dialog title and filter name come from the language of the window, through the same table as the other dialogs of the shell (`electron/labels.ts`).
- **Drop**: no host function. The page reads `File` objects from the drop event (`file.size` first, then `arrayBuffer()`), which works in the web build and in Electron without a path. The page cancels `dragover` and `drop` so that the window never navigates to a dropped file.

Shell-dependent parts, in short: only the file chooser (`openImages`) and the Content Security Policy (`img-src 'self' blob:`, the only widening). Everything else (validation, strip, sanitize, hash, placement, undo, save) is the same in the web build and the desktop app.

### D7. Assets that no shape uses are not saved

The editor keeps every asset it has seen in the session (so that undo, redo and paste work) and `Document.assets` keeps declaring them. `board_file::encode` computes the set of identities named by the shapes (`shape.asset`) and writes, and declares in `document.json`, only those; an unused asset is neither written nor declared. `decode` refuses a document that has a shape whose `asset` is not declared (`OpenError::Invalid`). Opening a file then saving it again keeps every used asset. The existing codec and e2e tests that add an asset with no shape (`add_asset_bytes` tests in `board-wasm/file.rs`, `crates/board-file/tests/codec.rs`, `e2e/document-file.spec.ts`) change with the same intention: the asset gets a shape that uses it, and new tests check that an unused asset is not written.

### D8. Copy, paste, duplicate

The clipboard text already carries the shapes as JSON, so an image copies as `{ kind: "image", asset: "<sha>", ... }` and no bytes. On paste, the editor drops each shape whose definition has `image` and whose `asset` the session does not hold (`editor.asset(id)` is `None`), silently, and the rest of the fragment is pasted. A fragment that is only dropped images changes nothing (no entry, selection kept, no alert), as for the legend. Inside one document and one window the session holds the asset even after a delete, so copy, cut, paste and duplicate always work there. **Documented limit**: a fragment pasted into another window whose document lacks the asset loses that image, because the clipboard text does not carry the bytes (they could be several MiB; the system clipboard is also untrusted text). If the other window holds the same asset (the same file was imported there or the document came from the same file) the image pastes. A later change may add the bytes to the clipboard.

### D9. Resize with the ratio of the picture

`ResizeSpec.keep_own_ratio` makes `kept_ratio()` in `editor_resize.rs` return `snapshot.w / snapshot.h` at the start of the gesture instead of the fixed `keep_ratio` of the kind. The existing ratio code (`resize.rs`: corner along the diagonal, edges about the other axis' center, with or without Shift) is reused without a change. The minimum is 24 by 24 (`min_w`, `min_h`), which with a kept ratio means the shorter side stops at 24. Like the stars and stamps, an image keeps its size when its Base is scaled (the branch that reads `keep_ratio.is_none()` in `editor_resize.rs` also tests `keep_own_ratio`). The size commands skip it, as they skip a kind with a ratio.

### D10. The button, the pictogram, the names

`FILE_COMMANDS` gets `{ id: 'import-image-button', label: 'toolbar.importImage', icon: 'ui-import-image' }` after Properties; `Toolbar.tsx` maps it to the gateway call. The pictogram is Lucide `image-plus` (ISC), stored as `assets/pictos/ui-import-image.svg` with its row in `assets/pictos/README.md` (never Microsoft Office icons). New keys: `toolbar.importImage`, `kind.image`, `error.imageTooLarge`, `error.imageUnsupported`, `error.imageUnsafe`, in `en.ts` and `fr.ts`. The alert line is `"<file name>: <message>"`; the name is content and is not translated.

### D11. Width of the one-row top bar

With six File buttons the two groups need a little more room before the Display group wraps. The scenario "Both groups stay visible in a narrow window" is written at 620 by 360 (580 plus one button of about 40). As in `save-as-button` (D9) and `document-properties`, the apply step measures the real width, and moves the number of the scenario with the same intention (behavior unchanged) if the measure differs, saying so in the commit.

### D12. Reusable pieces for `unfix-cards`

The cards are images with a banner. These are the functions the next change reuses unchanged:

| Piece | Where | Used here by | `unfix-cards` uses it to |
|---|---|---|---|
| 1. Add one image asset from bytes and a media type | `board_file::image::prepare` + `board-wasm` `prepare_image` + `BoardGateway.addImageAsset(bytes)` | the import | add the bundled card PNG of `assets/cards/` as an asset (same validation, strip and hash) |
| 2. Place an image at a point with a cascade | `Editor::place_images` with `Layout::Cascade`, `fit_longer_side` | the button and the drop | place one card at the center of the view |
| 3. Place several images in one undo step as a grid | `Editor::place_images` with `Layout::Grid { columns, gap }` | no caller today, `cargo test` only | place the 82 cards or a chosen set |
| 4. Draw an image with an optional strip under it | `drawImage(shape, url, { strip? })` in `figure.ts` (the hook does nothing here) | the board | draw the banner under the card |
| 5. One drawing for the export | `drawImage` is the only function that draws an image | the board | the export reads it |
| 6. One `drop` and one `openImages` path into `importImageFiles` | `BoardGateway.importImageFiles` | button, drop | not needed |

The `image` row can carry more than a picture: a later kind (a card) is a new row that shows an asset (`image: Some(...)`) and adds its banner and text properties; no rule reads the key `image`.

## Risks / Trade-offs

- [The SVG sanitizer misses a trick] → the defense is two layers: the sanitizer, and the drawing through an `<img>`/`<image>` from a blob URL under a Content Security Policy that blocks every outside origin (an SVG drawn as a picture cannot run script or load a resource). A test sets a flag in a script and asserts that it never runs. A file the sanitizer is unsure about (CSS with an escape) is refused rather than guessed.
- [A new dependency, `quick-xml`] → pure Rust, pinned exactly, `board-file` only; the fallback is a small tokenizer; flagged for the owner's review.
- [The `blob:` source widens the Content Security Policy] → images only, and a blob exists only if the page created it; a test pins the policy string, and one checks that `data:`, web and `file:` images still fail.
- [A damaged picture whose structure passes] → the page decodes before placing and refuses it.
- [An unused asset stays in memory for the session] → it is a few MiB at most per file; it is dropped at the next open or new document and never saved.
- [A pasted image loses itself in another window without its asset] → documented limit (D8); silent, as the brief decided.
- [A deleted-then-redone image in the replay logs] → `PlaceImages` ignores an asset the session lacks, so a native replay of a recorded log cannot panic. No parity fixture is added or regenerated.
- [The numbers of the counting tests change (42 to 43 kinds, 14 to 15 hidden, five to six File buttons, a Tab path with one more stop)] → they are listed in the tasks and edited with the same intention, never weakened.
- [An EXIF stripped JPEG could lose its orientation] → the Exif orientation tag is metadata and is removed with the segment, so a phone photo taken in portrait may show sideways after the strip. The brief decided "always strip, remove the segments without re-encoding"; rotating the pixels would be a re-encode. This is the cost of the decision and is reported to the owner at the end of apply; a later change could bake the orientation into a lossless rotation.
- [A 20 MiB file as bytes in the page, copied twice (JS to wasm and back)] → acceptable for an occasional import; the limit and the lazy read (D6) keep a larger file out.

## Choices made without the owner (the run is autonomous), to review

1. 20 MiB for "20 MB". 2. A drop places the first image on the pointer. 3. Layer 90. 4. The image is left out of the footprint of a Base and keeps its size when its Base is scaled. 5. SVG without a size is 300 by 150; units converted at 96 per inch. 6. The ICC profile and the Adobe segment of a JPEG are kept (D2). 7. `quick-xml` as the XML dependency (D3). 8. The page decodes the picture before placing it (D5). 9. A refused file does not stop the other files of an import. 10. The one-row width of the top bar moves from 580 to 620 (D11). 11. The Exif orientation is lost with the Exif.

## Decisions taken during apply (all small, to review)

1. **`drawImage` lives in `src/app/board/image-layer.ts`, not in `figure.ts`.** `figure.ts` imports the
   pictogram set, which parses SVG with `DOMParser` when the module loads, so a Vitest test in Node cannot
   import it. `image-layer.ts` has no such import; `scene.ts` calls it. It is still the one function that
   draws an image (the board, the cards, the export).
2. **The decode check uses a bitmap for a PNG or a JPEG.** An `Image.decode()` on a blob URL resolved for
   a PNG whose compressed pixels are not a zlib stream; `createImageBitmap(blob)` rejects it. An SVG is
   decoded with an image element, since a bitmap cannot be made from an SVG in every browser.
3. **`prepare_image` answers `fresh`, and `discard_asset` exists.** The core adds the asset before the page
   decodes the picture, so a file refused afterwards must not leave an asset: `Board.discard_asset(id)`
   forgets an asset that no shape names, and the page calls it only when `fresh` says the session did not
   hold the asset before.
4. **JPEG segments, refined.** An `APP0` is kept only when it is JFIF (a `JFXX` thumbnail goes), an `APP2`
   only when it is `ICC_PROFILE` (a Flashpix or MPF segment goes), an `APP14` only when it is `Adobe`;
   the extension segments `JPG0` to `JPG13` go with the comments. The bytes after the end marker of a
   JPEG and after `IEND` of a PNG are dropped (they can carry a hidden payload). A reserved marker code is
   `Unsupported`.
5. **SVG, refined.** The prefixes are rewritten on output: every kept element is in the default SVG
   namespace, `xlink:href` keeps its prefix, `xml:space` and `xml:lang` are the only `xml:` attributes,
   and a document with no namespace at all is read as SVG. An attribute (not a `style` one) whose value
   has an outside `url(` is dropped rather than refusing the file; only `style` makes a file `Unsafe`. A
   `use`, `image` or `feImage` with no surviving reference is removed. The text of a `style` element is
   checked as a whole when the element ends, so an entity or a CDATA cannot split a keyword.
6. **Undo and redo select nothing.** The spec says that a redo brings the image back "selected as an
   inserted shape is"; in the editor undo and redo never select anything (`editor.rs`), so after a redo
   the image is drawn and not selected, as every inserted shape is. No spec text changes.
7. **The shell refuses any argument.** The preload forwards the arguments it gets to the handler, which
   refuses a call that has any before it shows a dialog ("A malformed call is ignored").
8. **`readImageFiles` (`src/host/read-images.ts`)** is shared by the web file input and the drop, so the
   limit and the two reasons are written once.
9. **The drop is handled on `document`**, with the point inside the board as the condition, so that a file
   dropped on a floating toolbar of the board does not make the window navigate; a drop with no file is
   not touched (a text may be dropped in the text editor).
