# 0052 — Importing images

- **Date**: 2026-10-30
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `image-import` (issue #86), before `unfix-cards`
- **Builds on** 0012 (the Rust codec owns the archive, the page only moves bytes), 0018 (the page
  never sees a path), 0028 (the role and the properties of a definition, never the key), 0050 and
  0051 (the model of a kind added as a row with data properties)

## Context

A diagram often needs a picture next to the symbols: a logo, a photo of a team, a screenshot. Until
now the only pictures on the board were the pictograms and the faces that the application draws
itself. The cards that the owner wants next (`unfix-cards`) are images with a banner, so they need
the same piece: a shape that shows an image stored in the document. A picture from anywhere is also
untrusted: it may be huge, carry a GPS position, or be an SVG with a script.

## Decisions

1. **One kind, `image`, and one optional field, `asset`.** A row of the table in the Note family,
   rank 90 (above the avatars and annotations at 80, below the Post-it at 100), the role of an
   annotation (contained, contains nothing, hit on its box, left out of the footprint of a Base),
   no text, no pictogram, no shadow, no rotation, hidden from the palette (43 kinds, 15 hidden).
   `Shape.asset` is the lowercase SHA-256 of the stored bytes, written only when set, so a document
   without an image is written as before and the format version stays 1. Two properties of a
   definition carry the numbers and the behavior: `image: Some(ImageSpec { max_side: 400, cascade:
   24 })` and `resize.keep_own_ratio` (the box keeps the ratio it has when the gesture begins, which
   is the ratio of its picture). No rule reads the key `image`.
2. **The work is done in Rust, from bytes to bytes.** `board_file::image::prepare` sniffs the
   content (never the name or the media type the host gives), checks the structure, strips,
   sanitizes and reads the natural size. The limit is 20 MiB (20 971 520 bytes; the page and the
   shell hold a copy, a test pins the three). PNG: the chunks `tEXt`, `zTXt`, `iTXt`, `eXIf` and
   `tIME` are dropped, everything else is copied with its CRC, what follows `IEND` is dropped.
   JPEG: the segments are walked and the entropy-coded data copied untouched; dropped are the Exif
   and XMP segment, the comments, the other application segments (an `APP0` that is not JFIF, an
   `APP2` that is not a color profile, an `APP14` that is not Adobe, the Photoshop IPTC) and the
   extension segments; kept are the JFIF header, the ICC profile, the Adobe transform and every
   segment decoding needs. The identity is the hash of what is stored, so a JPEG with and without
   Exif is one asset. A file without metadata is stored byte for byte.
3. **A sanitizer for SVG, and a second line of defense.** `quick-xml` 0.42.0 (pinned, one new
   dependency, builds for `wasm32-unknown-unknown`) reads the file and a new document is written
   from the elements and attributes that are kept: a list of drawing elements; no `script`, no
   `foreignObject`, no `a`, no animation; no `on*`; no `href` that is not `#id` or a `data:` picture;
   no `javascript:`; no comment, no `metadata`, no foreign namespace. The prefixes are rewritten (the
   SVG elements in the default namespace, `xlink:href`), so that a prefix cannot hide an element.
   A `style` element or attribute with `@import`, `expression(`, `javascript:`, a backslash or an
   outside `url(` makes the file refused, as does a document type with an entity. Then the page draws
   the SVG as an `image` from a blob URL: no script runs and no resource loads whatever the
   sanitizer missed, and the markup is never inlined.
4. **Placement in the core, one input, one step.** `placement::fit_longer_side`,
   `Editor::place_images(items, anchor, Layout::Cascade | Layout::Grid)` and `Input::PlaceImages`
   place the images centered on the view (or on the pointer of a drop), 24 units apart, in the paint
   order of rank 90, with the parent of the container under their center, selected, as one `Create`
   batch. An item whose asset the session lacks is ignored, so a replay of a log cannot break.
5. **The asset enters the session before the input.** `prepare_image` (wasm) adds the asset and
   answers `{ assetId, fresh, mime, width, height }`; the page decodes the picture once (a bitmap
   for a PNG or a JPEG, because an image element reports damaged pixels as loaded; an image for an
   SVG) and discards a fresh asset it cannot decode, so a refused file leaves nothing behind.
6. **The codec writes the assets that a shape names and no other.** An image deleted or whose import
   was undone leaves no asset in the file; identical bytes are one entry. `decode` refuses a shape
   that names an undeclared asset and ignores an asset on a kind that shows none. The editor keeps
   every asset it has seen during the session, so undo, redo and paste work.
7. **The host.** `HostAdapter.openImages()` answers `HostImage[]` (a file name alone, bytes or no
   bytes and `tooLarge` or `unreadable`). The web build uses a file input; the desktop shell the
   native open dialog (multiple files, the four extensions, a title and a filter name in the
   language of the document), reads the files itself, never reads a file over 20 MiB and answers
   names and bytes only. The preload forwards its arguments so that the handler refuses a call that
   has any. A drop reads `File` objects (no path) and shares `readImageFiles` with the web host.
   The Content Security Policy gains `blob:` in `img-src` and nothing else.
8. **Copy, paste and duplicate** keep the `asset`. A fragment pasted into a window whose session
   lacks the asset drops that image silently (the clipboard text names the asset and carries no
   bytes); the other shapes are pasted; a fragment of such images alone changes nothing.
9. **The pieces for `unfix-cards`**: `prepare_image` / `addImageAsset`, `place_images` with a
   cascade, `place_images` with a grid (tested, no caller), `drawImage(box, url, { strip })` (the
   strip is a hook that does nothing), one drawing for the board and the export. `design.md` of the
   change lists them.

## Consequences

- The Exif orientation tag is metadata and goes with the Exif segment: a portrait photo from a phone
  may show sideways. Rotating the pixels would be a re-encode; a later change could bake the
  orientation into a lossless rotation.
- The clipboard does not carry bytes: an image pasted into another window that lacks the asset is
  lost, silently.
- Tests that count the kinds (42 to 43), the hidden kinds (14 to 15), the non-peers (25 to 26) and
  the buttons of the File group (five to six) changed with the same intention.
