# 0013 - Rich text, edit mode, text measures and resize

**Status**: Accepted (2026-10-20, change `rich-post-it`). The owner tried the app on 2026-10-20, found and had fixed two layout bugs (text overflowing the note, a word cut in the middle), then validated the choices listed under "Choices to confirm" and gave the go. The manual check of input methods (dead keys, composition) was not done and stays open (see below and `docs/open-questions.md`). The owner decided before the design: the generic resize with eight handles, a text format of our own inspired by Markdown, left alignment by default, growth in height when the text does not fit at the smallest size.

## Context

After `foundations` (0012) a shape had no content. This change gives a shape text, with the Post-it as the first kind that carries it, and a resize that works for any kind whose definition allows it. Determinism is a product property (0011, C2): native, Chromium and WebKit replay a recorded session bit for bit. Text layout is the one thing the core cannot compute, because it depends on the fonts of the machine. Every decision below follows from keeping that property.

## Decision 1: the text is one string, its meaning belongs to the core

`Shape.text: Option<String>` (absent in the file when there is no text). A definition gets two optional data parts, `text` (font range 8 to 72, padding 12, line height 1.3) and `resize` (minimum 60 by 60); the core reads the parts, never the key. The Post-it is the only row that has them (role Free, layer 6, 200 by 200, fill `#fff3a0`, border `#d9c24a`; the colors are a placeholder, `unfix/` has no post-it).

The grammar lives once, in `crates/board-core/src/richtext.rs`, and is tested natively. The page never parses the string: it asks the binding for the structure (`read_text`) and gives one back (`write_text`). The structure is exported to TypeScript with `tsify`.

### The format (the README of the dialect)

A paragraph is a line; a line feed separates paragraphs; an empty line is an empty paragraph.

| Meaning | Written | Notes |
|---|---|---|
| bold | `**x**` | |
| italic | `*x*` | |
| bold and italic | `***x***` | |
| underline | `++x++` | Markdown has none. Choice to confirm. |
| heading 1, 2, 3 | `# `, `## `, `### ` | start of the line, one level per line |
| bullet | `- ` | flat: no nesting, no numbering |
| link | `[x](url)` | schemes `http`, `https`, `mailto` only |
| alignment | `::left::`, `::center::`, `::right::` + a space | first token of the line, before the heading or bullet marker; `::left::` is read, never written |

**Escapes.** A backslash before a character gives the character. The writer escapes `\ * + [ ]` in text, `\ ( )` in a link address, and a marker that would be read as one at the start of a line (`#`, `-`, `:`, `!`). The reader accepts a backslash before `\ * + [ ] ( ) # - : !`; before anything else a backslash is a character.

**Canonical form.** Marks open from the outside to the inside in the order link, underline, bold, italic. Adjacent runs with the same marks are merged. The property tested with a generated sequence (a fixed pseudo-random generator, to respect the determinism guard) is `read(write(m)) == m` for every normalized structure and `write(read(s)) == s` for every canonical string. `CommitText` stores `write(read(text))`, so a file always holds canonical text, and an empty text is stored as no text.

**Totality.** Reading never fails. A delimiter without a match is the character it is, an unknown `::word::` is text, a stray backslash is a backslash, HTML and `![i](a.png)` are characters, and a link whose scheme is not accepted keeps its text and loses the link. A file is never refused because of a text. A `javascript:` address cannot enter by a document (the reader drops it) or by the user (the link command checks the scheme: `link_address`).

*Rejected*: ProseMirror JSON in the file (ties the file to the library's versions, and the core would store what it cannot read); a TypeScript parser in the page (two implementations of a file format, one not tested by `cargo test`); HTML (needs a sanitizer, and a file that can carry a script is a risk we avoid by having no markup).

## Decision 2: edit mode is session state of the core

`Editor.editing: Option<ShapeId>` is like the selection: not a record and not a step. The core enters it on raw input, in three places: the second release of a double click (two presses on the same shape within 450 ms and 4 screen pixels, by the timestamps of the events), Enter with exactly one text-capable shape selected, and the end of a creation of a text-capable kind. `Delta.editing` tells the page to mount or remove the editor. While it is set, the core ignores pointer and key inputs and keeps `Wheel`; the page does not forward them either (second line of defense).

The session ends with `Input::CommitText { text, min_height, t }`: normalize, store none for an empty text, grow `h` to `min_height` (never shrink), and record one `Modify` entry only if something changed. A session that changes nothing adds no step and leaves the redo stack alone. Creating a post-it and typing in it are two steps.

Two histories exist during a session: the editor's (ProseMirror, the typing of the session) and the document's. The boundary is exact and tested: the undo shortcut in an open post-it acts on the typing, never reaches the document, and does nothing once the typing is all undone.

## Decision 3: the text measure is data, not a callback

The core needs the height a text needs at the smallest font for a width, in three places (commit, resize minimum, grown post-it). It cannot compute it. Instead of a synchronous callback to the page (foreseen in 0010), the page sends the measure as input: `TextMeasured { id, width, min_height, t }` during a resize, and `min_height` inside `CommitText`. Both are in the recorded log, so a replay in `cargo test` needs no browser and no font. The gateway makes the two calls (the move and the measure) in the same task, so the browser never paints the intermediate state.

The fixture `post-it-text` (create, `CommitText`, resize by a handle with 12 measures, undo, undo, redo) replays bit for bit natively, in Chromium and in WebKit, with the three older fixtures unchanged.

## Decision 4: the font size is a view computation

The size is derived from (text, box, definition), drawn by the page, and never in the document. A hidden measuring element with the same CSS as the drawn text and the editor is filled with the HTML of the shape; a second one, with `width: min-content` and no break inside a word, gives the width of the widest word. A bisection over whole sizes 8 to 72 finds the largest at which the height fits and no word has to be broken (found by the owner on 2026-10-20: a height-only fit chose a size where `maintenant` was cut in two; a word is now broken only when it does not fit at 8, and then only the height decides) (about 7 measures per fit, 0.1 to 1 ms, 0011 C6). Results are cached by (text, w, h) and exposed as `data-fontsize`. Headings are `2em`, `1.5em`, `1.25em`, bullets indent by `1.2em`, `overflow-wrap: anywhere`. The editor, the drawn text and the measuring element must lay text out with the same properties, not only the same class: TipTap injects `white-space: break-spaces` and no ligatures on `.ProseMirror`, which made a word that fills a line exactly move down in the editor only, and the text overflowed the note (found by the owner on 2026-10-20, fixed in `rich-text.css`, covered by `The text stays in the box at every width, open or closed`). Fonts are a system stack, so absolute sizes differ between machines; the tests assert relations (fits, one more does not, a larger box gives a larger size) and a few bounds.

## Decision 5: drawing and editor overlay

- **Display**: a `<foreignObject>` in the shape's `<g>`, `pointer-events: none` except on a link, with the HTML built from `read_text`. The same markup and CSS as the editor, so leaving the edit mode moves nothing.
- **Editor**: one TipTap instance per session in an absolutely positioned `div` with `transform: scale(zoom)` placed from the camera, matching the foreignObject within one pixel at every zoom. Focus is given in the task that mounts it; no start-up timer, no select-all. Extensions are reduced to the nodes and marks of the format: document, paragraph, text, headings 1 to 3, flat bullet list, bold, italic, underline, link (`openOnClick: false`, `autolink: false`), text align (kept on Enter), undo/redo. Block input rules (`# `, `- `) stay; inline input rules are removed, so `**x**` typed stays text. A small `Blocks` extension makes plain, heading and bullet exclusive, as the format has one block per paragraph. Shift+Enter acts as Enter.
- **Toolbar**: React, anchored above the open post-it (below when there is no room), in screen pixels at every zoom, clamped to the board, following the camera. Buttons keep focus and selection. The link field checks the scheme and completes `https://`.
- **Press outside** commits first, then the press acts as usual. The language selector is part of the text UI for this purpose: a real press on it does not leave the edit mode (spec `i18n`). This is the one control outside the post-it and its toolbar that does not commit; the palette and the canvas still do (spec `post-it`).
- **Links** open with the accelerator key through `HostAdapter.openExternal(url)`; the web adapter uses `window.open(url, '_blank', 'noopener,noreferrer')`, the desktop shell will use its own. The page checks the address again before handing it to the host.

## Decision 6: resize is one gesture of the core

`Gesture::Resizing`: a press is a resize press when exactly one shape is selected, its definition has `resize`, nothing is being edited, and the press hits a handle (hit square 12 screen pixels, drawn handle 8, corners tested before edges, so the geometry is independent of the zoom). The opposite corner or edge is the anchor; Alt resizes about the center; Shift keeps the ratio on a corner; the size is clamped to the minimum with no flip; modifiers are read at every move. Escape restores and records nothing. The release records one entry, or none if nothing changed. `TextMeasured` re-clamps a resize in progress and keeps the opposite edge. Only the Post-it enables it; a later change that enables it for a Base or a member has to teach `base-non-overlap` the resize (named as a risk, not built).

## Measures

All taken on 2026-10-20 on the development machine (macOS), release build.

| Measure | `main` | `change/rich-post-it` | Note |
|---|---|---|---|
| JavaScript bundle | 241.66 kB (76.44 kB gzip) | 629.62 kB (199.54 kB gzip) | TipTap and ProseMirror: +388 kB (+123 kB gzip) |
| CSS | none | 0.67 kB (0.34 kB gzip) | |
| WASM | 686 kB (243 kB gzip) | 750 kB (264 kB gzip) | +64 kB: the text format, the resize gesture, the edit mode. 0012 asked to watch this when text landed. |

Fluidity (`e2e/fluidity.spec.ts`, run alone, 120 moves, limit 8 ms at p95 per move; idle frame 16.7 ms in Chromium, 17 ms in WebKit):

| Scenario | Chromium p50 / p95 / max | WebKit p50 / p95 / max |
|---|---|---|
| Free drag | 0.3 / 0.6 / 1.7 ms | 0 / 1 / 2 ms |
| Drag against an obstacle | 3.3 / 4.0 / 7.7 ms | 3 / 4 / 9 ms |
| Resize of a post-it with 200 words | 1.0 / 1.9 / 2.4 ms | 2 / 4 / 4 ms |

The first CI run on a Linux runner (WebKit, software rendering) gave 21 ms at p95 for that resize, over the 8 ms limit, where the machine above gave 5. Two changes in the view brought it down without touching the limit: the width of the widest word is cached by font size (CI: 11 ms), and the search for the font size starts from the size found at the previous move and doubles its step, which takes two or three measures instead of eight and gives the same size as the bisection with any starting point (a unit test checks it). The figures above are after both. On that runner the resize still takes 11 ms at p95 (6 ms at p50): the core takes 0 to 1 ms and the update of the scene 2 ms, and the rest is the layout of the text at each move that D4 plans, which is slow in software on a shared machine. The owner decided on 2026-10-20 to keep the limit of 8 ms everywhere but for this scenario on WebKit in CI, where it is 16 ms (`TEXT_RESIZE_CI_WEBKIT_P95_MS` in `e2e/fluidity.spec.ts`), the same kind of carve-out as the frame intervals there. The resize of a text shape pays for the measure at every move (draw p95 2.3 ms in Chromium, 2 ms in WebKit) and stays inside the budget; only text shapes pay. Frame medians equal the idle ones in every scenario. The browsers' timers differ in resolution (WebKit rounds to whole milliseconds), which is why the WebKit figures are integers.

## Probe results (group 1)

The two throw-away probes of group 1 (a `foreignObject` with HTML text in a scaled and translated SVG group at zooms 5 %, 100 %, 400 % and 800 % against an absolutely positioned `div`; 40 characters and 16 arrow keys sent with no pause into a TipTap instance mounted at once) were closed with the stop condition of task 1.2 not triggered, and the design went on with the `foreignObject` and without its fallback layer of HTML boxes. **The figures of those runs were not written down** (the probe file was deleted as planned, and the commit that closed the group kept no numbers), so they cannot be quoted here. What stands in their place is the suite, which checks the same properties on both engines on every run: the editor box matches the box of the shape after a zoom and a pan (`The camera still moves`), the font size is the same at several zooms (`The font size does not depend on the zoom`), and fast typing and fast arrow keys lose no character (`Fast keys are all applied`). The undo and redo scenarios that type, the ones most exposed to the start-up and key timing of 0008, were run eight times in a row on both engines (176 runs) with no failure, after one test synchronized on the editor's selection instead of on a fixed delay.

## Manual IME check (task 7.5, pending)

Playwright cannot drive an input method. To do on macOS, in `npm run dev`, with a post-it open:

- [ ] A dead key (for example `^` then `e` gives `ê`; `´` then `e` gives `é`) inserts one character.
- [ ] A Japanese or Chinese composition (Hiragana or Pinyin): the underlined composition shows in the post-it, Enter confirms it, and the confirmed text is in the post-it after Escape.
- [ ] Pressing Escape during a composition cancels the composition and does not lose the text typed before it (note what it does).
- [ ] The text fits (font size) while the composition is open.

Result: not done by the owner at the time of the go (2026-10-20); it stays an open point, to do before the first release.

## Choices to confirm

These are choices the owner did not name. All were confirmed by the owner on 2026-10-20. Changing the first four later is a file format migration.

1. **`++x++` for underline.** The "inserted text" convention of several Markdown tools. Alternative: `<u>x</u>` (rejected: HTML needs a sanitizer) or no underline.
2. **`*x*` for italic and `**x**` for bold**, with `***x***` for both. The standard Markdown reading.
3. **The fixed order of marks** (link, underline, bold, italic), which makes the written form canonical.
4. **Flat bullets**, no nesting and no numbered lists in this change.
5. **Clamp instead of flip** in a resize: dragging past the opposite edge stops at the minimum size and does not mirror the shape.
6. **The toolbar is shown for the whole edit session**, with a collapsed caret as well as with a selection. Alternative: only with a selection.
7. **A post-it never shrinks back** when text is erased (the user resizes). Listed as an open question.

## Consequences

- A file with text opened by the previous version ignores the field and loses the text. `formatVersion` stays 1; acceptable before the first release.
- Fonts differ between machines, so the same document can get a different font size on another machine. That is by design: the size is derived, not stored.
- The bundle is 2.6 times larger. The editor could be loaded only when a post-it is opened for the first time; not done here, to be decided if the start-up time matters.
- The text capability is reusable: a later kind (free text, title) is a row of the table with a `text` part and no new code in the rules.
