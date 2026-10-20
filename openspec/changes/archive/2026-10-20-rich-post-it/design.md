# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behaviors. Starting point (after `foundations`, decision 0012):

- `board-model` holds `Shape { id, kind, parent, x, y, w, h, rotation }` and the table of definitions (`ShapeDef`: key, name key, role, primitive, layer, default size, style). A shape has no content.
- `board-core` has three gestures (`Pointing`, `Translating`, `Creating`), a history of `Create` / `Delete` / `Modify` operations, and `Input` variants that carry a timestamp `t` as data: the core reads no clock.
- The page is a gateway (`src/app/board/gateway.ts`, the only module that imports values from `src/core-pkg`) and a scene that draws SVG from deltas. Keyboard events are forwarded to the core from `window`.
- Determinism is a product property (0011, C2): native, Chromium and WebKit replay a recorded session bit for bit. Text layout is the one thing the core cannot compute (it depends on the browser's fonts), so every layout result must reach the core as recorded data.
- Decision 0010 pre-approved TipTap / ProseMirror for rich text, in a DOM overlay positioned from core coordinates, and named the cost of a WASM-to-JS measurement call as cheap (0011, C6: 1 µs per call; the DOM layout is the cost: 0.1 to 1 ms per fit).
- The owner decided, before this design: the generic resize with eight handles in this change; a text format of our own inspired by Markdown (bold, italic, underline, H1 to H3, bullets, links, `::center::` / `::right::` / `::left::` at the start of a paragraph, left by default); growth in height when the text does not fit at 8 px.

## Goals / Non-Goals

**Goals:**

- A text capability that any later kind reuses by a row of the table (`text` specification) and not by new code in the rules.
- The file format of the text is independent of the editor library, validated by the core and tested without a browser.
- One layout engine for display, editing and measuring, so that the post-it looks the same open and closed (spec `post-it`, "A post-it shows its formatted text").
- A resize mechanism written once for every shape.

**Non-Goals:**

- Free text and title shapes, post-it colors and fonts, connectors, nested or numbered lists, copy and paste of rich text, export of text, rotation, resize of the Base, Crew bar and Turf (they need the non-overlap and footprint rules), resize of several shapes.
- Optimizing beyond the budget of 0011 (8 ms per move at p95). Text is measured only for the shapes being edited or resized.

## Decisions

### D1. The text is a string in the model; its meaning is in the behavior layer

`Shape` gains `text: Option<String>` (`#[serde(default, skip_serializing_if = "Option::is_none")]`, so that old files and fixtures still read and a shape without text writes no field). `board-model` stays data. The meaning of the string (grammar, normalization) is behavior and lives in `board-core/src/richtext.rs` (D2).

`ShapeDef` gains two optional parts, both data:

```
text:      Option<TextSpec { min_font: 8, max_font: 72, padding: 12, line_height: 1.3 }>
resize:    Option<ResizeSpec { min_w: 60, min_h: 60 }>
```

A kind with `text: Some(..)` opens for editing and draws text; a kind with `resize: Some(..)` shows handles. Only the Post-it row has them. The core reads these parts, never the key (the rule of 0012, decision 2).

The Post-it row: key `postIt`, name key `kind.postIt`, role Free, primitive Rect, layer 6, default 200 by 200, fill `#fff3a0`, border `#d9c24a`. `unfix/02-lire-le-schema.md` has no post-it; the colors are a placeholder of the editor, as the spec says.

*Alternatives considered*: a `content` enum per kind (rejected: it is a closed list, like the `ShapeKind` enum that 0012 removed); a separate table of texts keyed by shape id (rejected: two homes for one fact, and undo of a shape would not carry its text); the text as structured JSON in the model (rejected with the choice of format below).

### D2. The text format: a dialect owned by the core

Decided by the owner (string, Markdown-inspired, alignment marker at the start of a paragraph). Details the owner left to the design, to validate:

| Element | Written | Notes |
|---|---|---|
| bold | `**x**` | |
| italic | `*x*` | |
| underline | `++x++` | Markdown has none; `++` is the "inserted text" convention of several Markdown tools and avoids HTML |
| heading | `# `, `## `, `### ` | one level per line |
| bullet | `- ` | flat, not numbered, not nested |
| link | `[x](url)` | schemes `http`, `https`, `mailto` only |
| alignment | `::left::`, `::center::`, `::right::` + space | first token of the line; `::left::` is read but never written |
| paragraph | one line | a line feed separates paragraphs; an empty line is an empty paragraph |
| escape | `\` before `\ * + [ ]` | and before a `#`, `-` or `:` that would start a marker at the start of a line |

Reading is **total**: a stack-based reader over the characters, where a delimiter without a match is a literal character, an unknown `::word::` is text, and a link whose scheme is not accepted keeps its text and drops the link. There is no error path, so a file can never be refused because of a text. Reading does not follow the flanking rules of CommonMark (spaces next to delimiters are allowed), because the writer escapes every literal delimiter and nothing else reads the string.

Writing is **canonical**: marks open from the outside to the inside in the order link, underline, bold, italic (bold and italic together are `***x***`); adjacent runs with the same marks are merged; the reader resolves a run of `*` against the stack (a `*` closes italic if italic is on top, `**` closes bold if bold is on top, otherwise they open). The property that the spec requires is on the structure, tested with a generated test (`proptest`-style, written by hand with a fixed pseudo-random sequence to keep the determinism rule): `read(write(m)) == m` for every normalized structure `m`, and `write(read(s)) == s` for every canonical string `s`. A non-canonical string (`::left:: x`, `__x__`) reads to a structure that writes back canonically; the editor therefore always stores canonical text because `CommitText` (D4) normalizes.

The structure is `RichText { paragraphs: [Paragraph { align, block: Plain | H1 | H2 | H3 | Bullet, runs: [Run { text, bold, italic, underline, link: Option<String> }] }] }`, generated to TypeScript with `tsify`, with `read` and `write` exported by the binding. There is exactly one implementation of the grammar, in Rust, tested natively; the page never parses the string.

*Alternatives considered*: ProseMirror JSON as is (rejected by the owner; couples the file to the library's versions and the core would store JSON it cannot read); a TypeScript parser in the page (rejected: two implementations of a file format, none tested by `cargo test`, and the layering says the page decides nothing); HTML (rejected: needs a sanitizer, and a file that opens a script is a risk we avoid by never having markup). The README of the format is written in `docs/decisions/0013`.

### D3. Edit mode is session state of the core; the page hosts the editor

```
 page (TipTap overlay)                    core (Rust)
 ---------------------                    -----------
 dblclick / Enter / creation  ----raw---> sees the input, sets editing = Some(id)
                              <--delta--- Delta.editing = Some(shape id)
 mounts the editor over the shape
 types, formats (TipTap owns the text, history and selection of the session)
 Escape / press outside  ---CommitText--> text normalized; height grown; one history entry;
                              <--delta--- editing = None
```

- `Editor.editing: Option<ShapeId>` is session state like the selection: not a record, never a step. It is in `Delta` (`editing`) so that the page mounts or removes the editor.
- The core enters the mode in three places, all on raw input: the second release of a double click (two presses on the same shape within 450 ms and 4 screen pixels, timestamps from the events), `Enter` with exactly one text-capable shape selected, and the end of a creation of a text-capable kind. A shape without `text` in its definition never opens.
- While `editing` is set, the core ignores pointer and key inputs and keeps `Wheel`, so that undo, Delete and Backspace cannot reach the document during a session (spec `post-it`, "While editing, the keyboard and the pointer belong to the text"). The page does not forward them either (D6); the core's refusal is a second line.
- The session ends with `Input::CommitText { text, min_height, t }` (the shape is `editing`). The core normalizes the text (`write(read(text))`), sets `text` to `None` when it is empty, sets `h = max(h, min_height)`, and records one `Modify` entry if the shape changed; if nothing changed, no entry and the redo stack is kept.
- Creation of a post-it is one `Create` entry; the session that follows is a second entry (spec `undo-redo`, "Creating and typing are two steps").

*Alternatives considered*: edit mode as state of the page only (rejected: the double-click and Enter rules are input rules, and a session recorded for replay would miss them); committing text on every keystroke (rejected: it breaks "one session, one step" and sends the string across the boundary per key); `Input::StartEdit` sent by the page (rejected: the page would decide).

### D4. Text measurement is data, not a callback

The core must know the height a text needs at the smallest font for a given width, in three places: the commit of a session (growth), the resize (the minimum height), and the grown post-it. It cannot compute it. Decision 0010 foresaw a callback; this design replaces it with **inputs that carry the measure**:

- `Input::TextMeasured { id, width, min_height, t }`: "at this width, the text of this shape needs this height at the font size of 8". Sent by the gateway after every change of width of a text shape during a resize. The core applies it to the gesture in progress (the height cannot be below `min_height`; the opposite edge stays fixed).
- `CommitText` carries `min_height` for the width at the time of the commit.

Both are in the recorded log, so a replay in `cargo test` needs no browser and no font (spec `board-core`, "Text edits and resizes replay identically").

Cost: for a resize, one extra core call per pointer move (the measure, 0.1 to 1 ms of DOM layout per 0011, C6, within the 8 ms budget). The gateway makes the two calls in the same task, so the browser never paints the intermediate state.

*Alternatives considered*: a synchronous callback from WASM to a JS measure function (rejected: replay parity would depend on the fonts of the machine, and the fixtures would no longer be bit-for-bit across native and browsers); a metric approximation in Rust (rejected: it would not match what the browser draws, and the spec says the box holds the text); storing the font size or the lines in the document (rejected: derived data with two homes; the spike chose derived, 0008 R2).

### D5. Auto-fit is a view computation

The font size is derived from (text, box size, definition) and drawn by the page; it is never in the document (spec `post-it`, "The font size is not in the document") and not in the core (the core has no layout).

- A hidden measuring element in the page, with the same CSS as the drawn text and the editor (one class, one font stack), is filled with the HTML of the shape. A bisection over whole sizes 8 to 72 finds the largest that fits `w - 2*padding` by `h - 2*padding` (the same method as the spike, 0008 R2: about 7 measures per fit, 0.1 to 1 ms). Headings are `2em`, `1.5em`, `1.25em` of the fitted size, bullets indent by `1.2em`, line height 1.3, `overflow-wrap: anywhere`.
- It runs when the text or the box of a text shape changes in the scene, and on every transaction of the editor while a session is open, synchronously before the frame, so that no intermediate size is painted ("no flicker"). Results are cached by (text, w, h). The size is exposed as `data-fontsize` on the text element, for the tests.
- The needed height at 8 px (`min_height`) comes from the same element.
- Fonts: a system font stack; sizes may differ between machines, which is why the spec checks relations (fits, one size more does not, larger box gives a larger size) and a few bounds (72 for an empty note) and not absolute sizes except where the font does not matter.

### D6. Drawing the text and hosting the editor

- **Display**: the scene draws the text of a shape in a `<foreignObject>` of the shape's `<g>`, with HTML built from the structure that the core returns (`read`). It is the same markup and CSS as the editor, so that leaving the edit mode moves nothing. It has `pointer-events: none`: the shape is hit as a whole.
- **Editor**: one TipTap instance, created when `delta.editing` is set, in an absolutely positioned `div` over the board. The `div` has the document size of the shape and a CSS `transform: scale(zoom)` placed from the camera, so that it matches the foreignObject exactly at every zoom (spec: "within one pixel"). It is positioned again at every delta. At commit, the editor's content is converted to the structure, written by the core's `write`, and sent with `CommitText`. The instance is destroyed on commit.
- **Extensions** (pinned): StarterKit reduced to document, paragraph, text, heading (levels 1 to 3), bullet list (no nesting: nested lists filtered by schema), bold, italic, history; plus underline, link (`openOnClick: false`, `autolink: false`, scheme check), text align (left, center, right; kept on Enter). Hard break, code, quote, strike, ordered list, rule are not installed. Shift+Enter is mapped to Enter. Block input rules for `# `, `## `, `### `, `- ` stay; inline input rules are removed (spec `rich-text`, "Inline markers typed stay text").
- **Conversion**: `src/app/text/convert.ts` maps structure to ProseMirror JSON and back. It is a pure function pair with a Vitest round trip; it contains no format rule (the core owns the format).
- **Layering**: `src/app/text/` imports types only from `core-pkg`. The gateway, the only module with values from the package, hands the text module a small `TextCodec { read, write }` object.
- **Formatting toolbar**: a React component shown for as long as `delta.editing` is set, anchored to the screen box of the open post-it (above it, centered; below it when there is no room above), in screen pixels (no zoom scaling), clamped to the board and repositioned at every delta, so that it follows the camera. Buttons keep focus and selection (`onMouseDown` default prevented). With a collapsed caret the mark buttons toggle the editor's stored marks and the block buttons act on the paragraph of the caret; the link button is disabled without a selection. Pressed state is read from the editor state at the selection or caret. Labels come from the dictionaries.
- **Link opening**: Cmd / Ctrl + press on a link calls `HostAdapter.openExternal(url)`. The web adapter calls `window.open(url, '_blank', 'noopener,noreferrer')`; the desktop shell will use its own. The scheme check is in the core's reader (for documents) and in the editor's link command (for the user); the host is not trusted to check.

### D7. Keyboard and pointer routing

- The gateway's `keydown` handler does not forward an event whose target is inside the editor or the toolbar, and does not prevent its default; with `delta.editing` set it forwards nothing. Delete, Backspace, arrows and the undo shortcut therefore reach the editor. The editor's undo is ProseMirror's history; at the start of the session the history is empty, so the shortcut does nothing (spec `undo-redo`).
- A `pointerdown` outside the editor and the toolbar commits first: a capture listener on `document` calls the commit, then lets the event reach the board or the palette. The same press then acts as usual (spec `post-it`, "Leaving the edit mode").
- Escape in the editor commits. Escape elsewhere is unchanged.
- The e2e pitfalls recorded in 0008 are avoided by construction: focus is given to the editor in the same task that mounts it (no start-up timer, no select-all), and the first test types with no pause; keys sent back to back are handled by the browser's own contenteditable queue, and a test sends 40 characters and 16 arrows with no pause to check it.

### D8. Resize is one gesture of the core, handles are data in the delta

- `Gesture::Resizing { handle, press, snapshot, ... }`. A press is a resize press when exactly one shape is selected, its definition has `resize`, nothing is being edited, and the press hits a handle (hit square 12 screen pixels centered on the handle, corners tested before edges). The handle geometry is in screen pixels (`HANDLE_SIZE = 8`, `HANDLE_HIT = 6`), so it is independent of the zoom; the rule that decides the hit is in the core.
- Resize math (rotation 0 only; handles are not offered for a rotated shape, and no kind rotates yet): the opposite corner or edge is the anchor; `Alt` makes the center the anchor; `Shift` on a corner projects the pointer on the diagonal that keeps the ratio of the snapshot; the size is clamped to `max(min_w, ...)` and `max(min_h, text_min_height)`, with no flip. Modifiers are read at every move. The movement threshold is the existing 4 pixels (`DRAG_DISTANCE`). Linear arithmetic only, in `f64`: no `libm` needed.
- Escape restores the snapshot, adds nothing to the history, and goes to `Canceled` like the move. The release records `Entry::between(snapshot)`; a resize that changed nothing records nothing.
- `Delta.selection` (the `Outline`s) already gives the page the box; the page draws the handles from it and from the definitions it holds (`resize.is_some()`), and chooses the cursor. Handle hit-testing stays in the core so that it is replayed.
- `TextMeasured` (D4) re-clamps a resize in progress.
- No non-overlap interplay: the Post-it is Free. When a later change enables resize for a Base or a member, the clamp of `base-non-overlap` has to learn the resize; that is named as a risk, not built here.

### D9. History and the file

- `Modify { before, after }` already carries a whole `Shape`, so `text` and `h` are restored together: one entry per session or resize needs no new operation.
- `board-file` writes `text` through the existing serde path. `float_roundtrip` and the repeatable bytes of 0012 are unchanged. A README line is not added.
- New fixtures: one recorded session (create a post-it, `CommitText`, resize with `TextMeasured`, undo, redo) in `crates/board-core/tests/fixtures/`, regenerated only on purpose.

### D10. Dependencies

`@tiptap/core`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/extension-link`, `@tiptap/extension-text-align` (MIT), pinned with exact versions when added; the bundle size and the WASM size are measured and recorded in 0013 (0012 asked to watch the WASM size when text lands). No new Rust dependency.

## Risks / Trade-offs

- [`foreignObject` under a scaled SVG group may misrender in WebKit (known engine differences with transforms, blur at zoom)] → the first task is a probe: an HTML text in a `foreignObject` at zooms 5 % to 800 % in both engines, compared with the editor overlay. If WebKit fails, the fallback is a second layer of absolutely positioned HTML boxes under the SVG overlay, driven by the same deltas; the specs do not change.
- [Browser fonts differ by machine, so layout-dependent assertions can be flaky] → tests assert relations and bounds, and the fixtures hold measures as data.
- [The TipTap editor keeps its own history during a session, so two histories exist] → the boundary is exact and tested: the editor's history is the session, the core's is the document; the core ignores undo while editing.
- [IME composition and dead keys in a contenteditable] → native to the browser, and one reason TipTap was chosen (0010). Playwright cannot drive an IME; the check is manual and noted in the tasks.
- [The dialect has edge cases (`***`, escapes at line starts)] → total reader, canonical writer, a generated round-trip test of both directions, and the README of the format in 0013.
- [One extra core call per pointer move during a resize of a text shape] → measured in the fluidity test; the budget is the 8 ms of 0011. Only text shapes pay.
- [A growing post-it never shrinks, so a rewritten note stays tall] → by the owner's choice; the user resizes. Open question below.
- [Resize is generic but only one kind uses it, so rules for the others are untested] → named as a Non-Goal; the definition flag keeps them off.

## Migration Plan

No migration: `text` is optional with a default, the new definition fields are compiled in, `formatVersion` stays 1 (a file with `text` opened by the previous version would ignore the field and lose the text; acceptable before the first release, and noted in 0013). Existing fixtures stay valid and are not regenerated. Rollback is reverting the branch.

## Open Questions

- Should a post-it shrink back when text is erased (the spec says no)? To decide after the owner tries it.
- None that changes the specs. The choices the owner did not name (`++x++` for underline, `*x*` for italic, the fixed order of marks, flat bullets) are decisions of D2, to confirm before the format is released: changing them later is a file format migration.
