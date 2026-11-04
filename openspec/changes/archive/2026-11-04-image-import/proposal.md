# Proposal

## Why

A diagram often needs a picture next to the symbols: a logo, a photo of a team, a screenshot, a sketch. Today the only pictures on the board are the pictograms and the avatar faces that the application draws itself. The user can put no image of their own on the board, and the cards that the owner wants next (change `unfix-cards`) are images with a banner, so they need the same piece: a shape that shows an image stored in the document. Issue #86.

## What Changes

- **An Import image button** in the File group of the top bar, after Properties. It opens a chooser for JPEG, PNG and SVG files, several at a time: the native dialog of the shell on the desktop (a new `HostAdapter` function, the page never sees a path), a file input in the web build. **Dropping image files on the board** imports them too.
- **A new kind `image`** (one row of the table): a shape that references an asset by its SHA-256. The asset is stored once in the `.ttufx` archive under that hash (`document-file`). The image is placed at the center of the view (at the pointer for a drop), scaled so that its longer side is at most 400 document units with its ratio kept (a smaller picture keeps its size), and selected. Several files are placed one after another, 24 units apart. **One import is one undo step.**
- **Layer, containment and resize.** The image is painted just below the Post-it (layer 90), is contained by the topmost container under its center, contains nothing, carries no text and is left out of the footprint of a Base. It is resized with the eight handles and always keeps the ratio of its picture; it keeps its size when its Base is scaled, as an avatar does.
- **Limits and safety.** A file over 20 MiB, an unreadable file, an unsupported file (including a text file renamed `.png`) and an SVG that cannot be made safe are refused with a message, and nothing is added. **EXIF and other metadata are always stripped** at import (JPEG: metadata segments removed without re-encoding the pixels; PNG: ancillary text, EXIF and time chunks dropped). **An SVG is sanitized** (no script, no event handler, no `foreignObject`, no external reference) and is drawn through an `<img>` with a blob URL, never inlined in the page. The Content Security Policy of the desktop shell gains `blob:` for images and nothing else.
- **Assets that no shape uses are not written at save.** An image deleted and not restored leaves no asset in the file; identical bytes are one asset. This replaces the sentence of `document-file` that left the matter to "the change that adds the first shape that uses an asset".
- **Copy, paste and duplicate** inside the same document keep the reference. A fragment pasted into a window whose document lacks the asset drops that image silently (a limit, written in `design.md`).
- **Reusable pieces**, built for the later `unfix-cards` change and named in `design.md`: add one asset from bytes and a media type, place an image at a point with a cascade offset, place several images in one undo step (cascade or grid), draw an image with an optional strip under it (a hook that does nothing here), and one drawing function that the export will share.
- **New interface text** in `fr` and `en` (button, kind name, three refusal messages) and one pictogram for the button.
- Tests that count the kinds (42 to 43, 14 hidden to 15), the buttons of the File group (five to six), or declare an asset that no shape uses change with the same intention.

## Capabilities

### New Capabilities

- `image-import`: the Import image button and the drop, the files accepted, the placement and size of an imported image, the refusals, the stripping of metadata, the sanitizing of an SVG, shared assets, copy and paste of an image.

### Modified Capabilities

- `document-file`: assets that no shape uses are not written; a shape stores the identity of its asset in the file and a file that names an undeclared asset is refused; the old sentence that deferred these matters is replaced.
- `shape-definitions`: 43 kinds (15 hidden); the definition says whether a kind shows an image of an asset and keeps the ratio of that image when resized; the `image` kind and its values (layer 90, contained, no text, no shadow, not rotatable, no footprint).
- `shape-lifecycle`: an imported image takes its place in the paint order and its parent like an avatar.
- `shape-resize`: an image keeps the ratio of its picture on every handle, has a minimum of 24 on its shorter side, and keeps its size when its Base is scaled.
- `desktop-shell`: the Import image command uses the native open dialog (filter, multiple selection, 20 MiB guard in the shell, no path to the page); the Content Security Policy allows `blob:` images.
- `undo-redo`: importing images is one undo step, a refused import is none.
- `icon-toolbar`: the File group holds six commands with Import image after Properties.
- `i18n`: the button, the kind and the refusal messages are named in both languages.

## Impact

- `crates/board-model`: the `image` row, `Shape.asset` (optional, written only when set), two properties of a definition (`image`: the kind shows an asset; `keep_own_ratio` on its resize part).
- `crates/board-file`: new `image.rs` (sniff, strip, sanitize, natural size, size limit, a pure function from bytes), the sanitizer dependency (`quick-xml`, exact version, see `design.md`), `encode` writes only referenced assets, `decode` refuses an undeclared asset; Rust tests.
- `crates/board-core`: `Input::PlaceImages`, placement helpers (`place_images`), resize with the own ratio, paste and duplicate that drop an image whose asset the session lacks, the layering test kept green; Rust tests.
- `crates/board-wasm`: `prepare_image` (validates, strips, sanitizes, hashes, stores, answers the identity and the natural size).
- `src/`: `HostAdapter.openImages()` and its web implementation; `BoardGateway` relays files and bytes; the scene draws an `image` through one shared function (blob URL cache); Toolbar button and top bar list; drop handling; `src/i18n/`; one pictogram in `assets/pictos/` with its row in `assets/pictos/README.md`.
- `electron/`: the `openImages` channel, handler, preload entry, 20 MiB guard, `img-src 'self' blob:` in `csp.ts`; no path reaches the page.
- Tests: new `e2e/image-import.spec.ts`, `e2e-desktop/` specs for the dialog, `e2e/helpers/files.ts` helpers (small fixture images under `e2e/fixtures/images/`); existing tests that count 42 kinds, 14 hidden kinds, five File buttons, or an asset used by no shape change with the same intention. No parity fixture is regenerated. `npm run test:desktop` runs before the apply step ends.
- Docs: decision record `docs/decisions/NNNN-image-import.md` (next free number) and its row in the index, written during apply.
