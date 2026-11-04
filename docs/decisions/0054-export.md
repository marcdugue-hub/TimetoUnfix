# 0054 — Exporting the drawing as SVG or PNG

- **Date**: 2026-11-04
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `export` (issue #88), after `rotation`, `image-import`, `legend` and `top-bar-split`
- **Builds on** 0012 (the page moves bytes, the host writes), 0017 (Electron, one Chromium), 0018 (the page never
  sees a path), 0052 (images), 0051 (the legend is a shape like the others)

## Context

A diagram is built to be shown, and the only way out of the editor was the `.ttufx` file, which only this
application reads. The product intent lists the export, with SVG and PNG first.

## Decisions

1. **One path from the board's own drawing.** The export copies the group the scene draws for each shape
   (`Scene.exportParts`, in paint order) and rewrites the copy: it draws no kind of its own, so a kind added to the
   table (the cards) is exported with no change. The box is measured on the drawn groups (`getBBox` and the turn of the
   shape), plus the shadow extent of the shared filter (18 units, constants in `board/shadow.ts`) and a margin of 32.
2. **The dialog and the choices.** An Export button after Import image, Cmd/Ctrl+Shift+X and a File menu entry open a
   modal dialog: format (SVG, PNG), scale (x1, x2, x4, PNG only, x2), Background (on) and Grid (the grid setting of the
   moment). The choices are the optional `export` field of `document.json` (four members, the version stays 1), read
   leniently (anything but four members of the right value reads as no choice), written only when a confirmed export
   changed one, as a setting: no undo step, no modified mark. They are recorded once the host wrote the file.
3. **The SVG** is self-contained: the used bundled families embedded with all their faces (base64 `@font-face`,
   fetched at export time from the page's own origin), the pictures as `data:` addresses, the text kept as a
   `foreignObject`, the rules of `.rich-text` in one `<style>`, no script, no address (a link loses its address). The
   system font is not embedded.
4. **The PNG goes through a canvas of the final size, in layers.** A blob SVG image with a `foreignObject` taints the
   canvas in Chromium, and the desktop policy (`img-src 'self' blob:`, unchanged) lets an image load no `data:`: so each
   text `foreignObject` becomes SVG `<text>` runs read from the live layout (`export/text.ts`), and a picture is drawn
   from its blob URL between two SVG layers, in paint order (`export/png.ts`). A PNG over 16 384 pixels on a side or 100
   megapixels is refused in the dialog (not reduced), with a message and a disabled button.
5. **`HostAdapter.saveExport(file, format)`**: a name and bytes, answered by the name written or `null`; the web host
   downloads, the shell shows the native save dialog of the window (one filter, the extension added, an atomic write,
   at most 512 MiB, the sender and the arguments checked) and touches neither the file of the window, the recent files nor
   the title. The page never sees a path.
6. **The key is Cmd/Ctrl+Shift+X.** It is no shortcut of the text editor (the editor holds Mod+B, I, U, Z, Y, A, Mod+Shift+Z, L, E, R, J and 8 and Mod+Alt+1 to 3), of the board (N, O, S, Shift+S, Z, Y, D, G, Shift+G, A) or of the shell menu, so the key and the File menu entry, which presses it, open the dialog also while a text is open. Cmd/Ctrl+Shift+E was the first choice and is the center alignment of a text. No Alt+letter (dead keys on macOS).
7. **No new dependency, no widening of the policy.** The button's pictogram is Lucide `image-down` (ISC). The one-row
   width of the top bar moves from 620 to 660 pixels (measured 646).

## Consequences

- A document exported on another machine draws a text with no font of its own in that machine's system font.
- An SVG viewer without `foreignObject` support (some slide software) shows no text: use the PNG there.
- The PNG places the list bullets by a rule of thumb and every other glyph at the x the browser laid it out.
- The choices reach the file only when the user saves for another reason.
- Not built: export of a selection or a frame, PDF, copy as a picture.
