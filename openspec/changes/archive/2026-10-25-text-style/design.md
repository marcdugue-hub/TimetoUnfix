# Design

## Context

See `proposal.md` — Why, and `specs/` for the requirements. The state that shapes the approach:

- Text is drawn, measured and edited in three places that must agree: `Scene.textNodes` (the SVG `foreignObject` inside the shape group), `TextOverlay` (the TipTap editor over the shape), and `DomMeasure` (three hidden elements of `TextLayout`). All three use the class `.rich-text` of `src/app/text/rich-text.css`, whose `font-family` is today the system stack, and the font size is set inline by the fit, never stored (`rich-post-it`, design D5).
- `TextLayout` owns the measure, the fit cache, the HTML cache and the last fitted size of each text. `fitFontSize` is pure and works through `ContentMeasure`; `TextSpec` comes from the definition (min and max font, padding, line height, color, alignment, `grow`, `plain`, `auto_font`).
- `Shape` already carries optional fields written only when set (`text`, `avatar`, `fill`, `iconFill`, `textFit`, `group`); the `.ttufx` codec and the clipboard fragment serialize the shape as a whole, and the format version is 1.
- `crates/board-core` holds every command and its one history entry. `Input::SetIconFill` is **swallowed** while a text is open; the editor's own undo acts on the typing while a session runs. `commit_text` reads the shape at commit time and records one entry, so anything recorded before the commit is already in `before`.
- The toolbars share one pattern (`BaseToolbar`, `ShapeToolbar`, `AvatarToolbar`): a session object published by the gateway (id, values, screen anchor), placement from the measured size, a press that keeps the focus off the board, `Delta.dragging` / `resizing` / `editing` to hide it, and a grid that needs room on its side. `ColorMenu` is the reusable swatch sub-menu; it already has an unused `automatic` first swatch and the `data-testid="shape-icon-color"` trigger.
- The four fonts must be drawn in the Electron shell under a content security policy that allows nothing but the application (`electron/csp.ts`, decision 0017), and the package ships its notices as `THIRD_PARTY_NOTICES`, emitted by the Vite plugin in `vite.config.ts` from a license file in the repository.
- `src/layering.test.ts` and `crates/board-core/tests/layering.rs` keep the layers apart: only the gateway imports values from `src/core-pkg`, the core decides, the page draws.

## Goals / Non-Goals

**Goals:**
- Two optional fields carry one font and one text color per shape, written only when set, with no format bump; copy, duplicate, paste and the file carry them with no code of their own.
- One catalogue of fonts, one loader and one `fontStack` function, used by the drawing, the editor and the measure, so the three cannot disagree.
- One `FontMenu` and one extended `ColorMenu`, used by every toolbar; one `PostItToolbar` shared by the Post-it and the free text.
- The fit cache, the measure and the fit carry the font, so a font change refits without a stale value.
- A font or color choice during an edit session is its own undo step and applies live.

**Non-Goals:**
- No per-selection, per-paragraph or per-mark style; the `richtext.rs` format does not change.
- No custom font upload, no font size choice, no other text decoration.
- No new unFIX rule: the color of a kind stays a style of the definition, the user may override it.
- No change to the `HostAdapter`, the shell, the file format version, the camera, the hit areas or the paint order.

## Decisions

### D1: Two optional fields, absent means the default

`crates/board-model/src/lib.rs` gains on `Shape`:

- `font: Option<String>` (`font` in JSON), `#[serde(default, skip_serializing_if = "Option::is_none")]`;
- `text_color: Option<String>` (`textColor`), the same attributes.

Absent `font` is the system font; absent `textColor` is Automatic. Both values are kept exactly as written, as `fill` and `iconFill` are: the core holds strings and knows no font key and no color. No normalization is done on read, unlike the white of `iconFill`: an unknown font key is drawn in the system font and written back unchanged (the spec asks it), and a `textColor` equal to the color of the kind stays, because the two are different choices for the user (an explicit Black versus Automatic) and because the color of the kind lives in the definition, which the core does not read for a style. Choosing System or Automatic sends `None`.

The clipboard text and the `.ttufx` codec serialize the shape as a whole, so both carry the fields with no code change; only their tests change. The format version stays 1.

Alternative rejected: normalizing a color equal to the kind color to `None`. It would need the definition's color inside the core, would turn an explicit choice into Automatic behind the user's back, and would make the written file depend on the kind.

### D2: Two core commands, one history entry each, accepted during an edit session

`crates/board-core/src/input.rs` gains:

- `SetFont { font: Option<String>, min_height: f64, t }`, `min_height` with `#[serde(default)]` and ignored when not finite or not positive;
- `SetTextColor { color: Option<String>, t }`.

`Editor::handle` routes them to a new `editor_text_style.rs`, which follows `change_base` / `set_icon_fill`:

1. return unless `Gesture::Idle`;
2. take the selection; return unless it holds exactly one id;
3. return unless `definition(&shape.kind).and_then(|d| d.text).is_some()` — every kind that carries text is covered by construction (Base, Turf, Crew, Forum, Post-it, free text, avatar), and a future kind without text is refused;
4. clone the shape as `before`, apply the change to `after`;
5. for the font only, when `min_height` is positive and the kind's text grows its shape, apply the height rule of `commit_text`: exactly the measured height (one line at least) for the auto free text, the greater of the current height and the measured height for a Post-it and a fitted free text; the page measured it, the core has no layout;
6. return when `after == before` — this is what makes "the current value adds no step" true;
7. write it, record `Entry { ops: vec![Op::Modify { before, after }] }`, mark the id dirty.

Neither input is added to the list of inputs that a text open for editing swallows (unlike `SetIconFill`): the brief requires the choice to apply at once and show live. The session's own entry is recorded later by `commit_text`, which reads `before` at that moment, so the style entry stays below the text entry in the history and the two are undone in reverse order (D9).

The avatar extent bookkeeping follows the font: `Extent` gains the font it was measured with, `settle_extents` drops the extent when the text **or the font** changed, and the `asked` map is keyed by `font|text`, so a font change lists a named avatar in `Delta.measure` again. A text color never changes an extent. This is measure bookkeeping, not a text rule.

The commands do not change the stored height for a shape whose text does not grow it (a label), and a color never changes a height.

### D3: The four fonts, bundled as latin woff2 only

`@fontsource/inter`, `@fontsource/lora`, `@fontsource/caveat` and `@fontsource/jetbrains-mono` (5.3.0, OFL-1.1) are devDependencies, like every UI library; nothing from `node_modules` ships. The page declares the 14 faces it uses in `src/app/text/fonts.css`, each with one source:

| Family | Key | Faces | woff2, bytes |
|---|---|---|---|
| Inter | `inter` | 400, 700, 400 italic, 700 italic | 23 664 + 24 356 + 25 040 + 25 868 = 98 928 |
| Lora | `lora` | 400, 700, 400 italic, 700 italic | 21 148 + 21 044 + 22 756 + 22 256 = 87 204 |
| Caveat | `caveat` | 400, 700 (no italic in the family) | 48 836 + 51 020 = 99 856 |
| JetBrains Mono | `jetbrains-mono` | 400, 700, 400 italic, 700 italic | 21 168 + 21 908 + 22 228 + 23 116 = 98 420 |

Total shipped: **384 408 bytes, about 375 KiB** of woff2, plus a ~2 KiB stylesheet. The installed packages take 9.1 MB in `node_modules` only. `Caveat` has no italic face: italic text in Caveat is the browser's synthetic oblique, the usual look of a handwriting font. Each `@font-face` uses the Latin file of the package (`url('@fontsource/<package>/files/<family>-latin-<weight>[-italic].woff2')`, which Vite resolves and emits) and `font-display: block`.

Only woff2 is declared: the application runs on Chromium alone (Electron, and the web bench in Chromium; Safari is not supported), so the woff fallback that the package CSS also references would ship about 450 KiB that no engine reads. Alternative rejected: importing `@fontsource/<family>/latin-<weight>.css`, which is the documented path but emits both formats.

`src/app/text/fonts.ts` holds one constant table:

```
FONTS = [
  { key: 'inter', nameKey: 'font.inter', family: 'Inter', stack: '"Inter", <system stack>' },
  ...
]
```

plus `SYSTEM_STACK` (the exact stack of `.rich-text`), `fontStack(key: string | undefined)` (the system stack for absent or unknown keys) and `loadFonts()`. `loadFonts` calls `document.fonts.load('400 16px "Inter"')`, `'700 ...'`, `'italic 400 ...'` and `'italic 700 ...'` for every face that exists and awaits `document.fonts.ready`. `BoardGateway.create` awaits it before it builds the scene, so **the first measure always sees the loaded faces**. A `document.fonts` `loadingdone` listener (or `document.fonts.ready` in a dev reload) clears the fit cache and redraws the last delta, so a fit is redone when a face arrives late. **`loadFonts` never rejects**: each `load` and the `ready` wait catch their failure, because a woff2 that is missing, blocked or cut makes `load` reject with a `NetworkError` and a rejection there kept the board from starting at all. The board then opens with the system stack, and the `loadingdone` listener still refits the text if the face arrives later (review finding on the apply, covered by `A font that fails to load leaves the board usable`).

Alternative rejected: loading only the fonts in use. The font menu draws every entry in its own font, so all four are needed as soon as a font menu can open; loading them once at start is simpler and makes the first measure right for a file that names a font.

### D4: The font is part of the measure, the fit and the cache

`TextLayout.fit`, `fitNow`, `extent` and `needed` gain a `font: string | undefined` argument, and every caller passes the shape's font: `Scene.textNodes`, `Scene.extentOf`, `Scene.neededHeight`, `TextOverlay.open` / `refit` / `commit`, and the test hook. `DomMeasure.setFont(stack)` sets `font-family` on its three elements; `FitCache.key` gets the family, and the `lastSizes` hint is keyed by the font too, so two shapes with the same text and box in different fonts are fitted apart.

The system font is not written inline: `Scene.textNodes` sets `font-family` only for a known font, so a default shape keeps the stack of `.rich-text` — the same string the measure element has — and the default fits, and therefore the parity fixtures, cannot change. The text element gains `data-font` (the key or the empty string) and `data-text-color`; both join the content signature of the shape group, so a change redraws it and a test reads the drawing without a pixel.

The color is `s.textColor ?? spec.color`: the definition's color is Automatic. Inside the `foreignObject` the rule `.rich-text a { color: #1a5fb4 }` keeps a link its own color and underline (the reading of the brief's two sentences, D11); no CSS change is needed.

The overlay keeps the font and the color of the open shape; a new `restyle(font, color)` sets them on the editor DOM and refits. The gateway calls it from `syncEditor` when the open shape's font or color changed in the delta, so a choice made from the text toolbar shows in the same task.

### D5: One shape, one font, and its height when the text grows the shape

A font change refits the text in its box. For a label that is enough. For a Post-it, a fitted free text or an auto free text the fit also decides the height the text needs, and the brief keeps the measure as data handed to the core: the page calls the existing `Scene.neededHeight(id, w)` on the selected shape (0 while a text is open, because the overlay owns the live height) and sends it as `min_height` with `setFont` (D2). The core applies the rule of `commit_text` inside the same history entry, so the change stays one gesture. While a text is open the overlay refits live, and `commit_text` stores the exact or grown height with the new font.

### D6: `ColorMenu` gains a test id, a default color and Automatic; `FontMenu` is its sibling

`src/app/ColorMenu.tsx`:

- a `testId` prop for the trigger (default `shape-icon-color`, so the disc sub-menu is unchanged) and a `defaultColor` prop for the disc shown when no value is held (default `#ffffff`, the text menu passes the color of the kind);
- the pressed rule: without an Automatic swatch the swatch of `value ?? defaultColor` is pressed (White for a disc with no color); with an Automatic swatch, Automatic is pressed when `value` is absent and a swatch is pressed only for a `value` equal to its hex — so a Facilitation Crew with Automatic does not mark the Black swatch;
- `AutomaticSwatch` gains `color`, the color drawn on its swatch (the color of the kind), instead of the hard-coded white.

`src/app/FontMenu.tsx` is built like `ColorMenu`: an `IconButton` with the new `ui-text-font` pictogram, `data-testid="text-font"`, `aria-expanded`, `data-font`, opening a one-column fieldset `font-menu` placed on the side with room, closed by a second press, a choice, a press outside and Escape (which stops there), ignoring a press on the page's own commands (`data-text-ui`), with each entry a full-width button drawn in its own stack and carrying `font-system` or `font-<key>`. It decides no rule: it sends the chosen key (or nothing for System) to its caller.

The pictogram is `assets/pictos/ui-text-font.svg` (Lucide `type`, ISC), added to `UI_ICON_KEYS` and to `assets/pictos/README.md`.

### D7: The gateway publishes the values and sends the two commands

`EditSession`, `BaseSession`, `ShapeSession` and `AvatarSession` gain `font`, `textColor` and `automaticColor` (the `text.color` of the definition), compared in the "same object" checks so a toolbar does not re-render on every frame. A new `TextSession { id, font, textColor, automaticColor, anchor }` is published in `UiState.text` when exactly one shape is selected, its definition has a `text` part and its role is `Free` (the Post-it and the free text), no gesture runs and no text is open.

Two commands: `setFont(font: string | undefined)` and `setTextColor(color: string | undefined)`. `setFont` reads the selection outline and asks `scene.neededHeight` for the measured height (0 with an open text) before sending `{ type: 'setFont', font, minHeight }`. The page maps System to `undefined` and Automatic to `undefined`; every other value is sent as is.

### D8: The toolbars

- `TextToolbar` gains a first group with the `FontMenu`, the `ColorMenu` of the text color and a separator, before the marks. For a plain text (the name of an avatar) it renders this first group only: no marks, no list, no alignment, no link. It receives the values and two callbacks from `BoardPage`; a press keeps the selection in the editor, and it is still inside `data-text-ui`, so the gateway does not end the edit on it. `BoardPage` renders it whenever a session exists, plain included (today it skips plain sessions).
- `BaseToolbar`, `ShapeToolbar` and `AvatarToolbar` add the two menus after their last button, with a divider before the font, in the order icon color, font, text color. Each menu keeps its own open state and reports it to the bar, whose placement reserves room when any is open; two menus of one bar may be open at once (nothing forbids it, and closing the other would make a second press close two things at once).
- `src/app/PostItToolbar.tsx` is built like `ShapeToolbar` (MARGIN 8, GAP 12, `MIN_GRID_ROOM`, `ResizeObserver`, clamp, `clearOfZoomCluster`, `data-testid="post-it-toolbar"`, a `key` by id in `BoardPage`, a press that keeps the focus) and holds the two menus only. It is mounted for `UiState.text` (Post-it or free text), so both share one component and the test id `post-it-toolbar`.
- `BoardPage` mounts, in this order and mutually exclusive by the gateway: `TextToolbar`, `PostItToolbar`, `AvatarToolbar`, `BaseToolbar`, `ShapeToolbar`, `CompositionPalette`.

### D9: One gesture, one step, even during an edit session

A font or color choice is **its own step**, recorded when it is made, whether a text is open or not. Alternatives:

- *Folded into the edit session* (rejected): the core would keep a pending style, the commit would merge it into the session entry, a choice followed by an empty session would need a special case to keep its step, and the redo of the session would replay a style the user chose separately. More state for a worse match with "one gesture is one step".
- *Refused while a text is open* (rejected): the brief requires the choice to apply at once and show live.

Because `commit_text` reads `before` when the session closes, the style entry is already below the session entry: undo once gives the text back with the chosen style, the next gives the former font or color. While the session is open, the shortcuts still act on the typing only (the TipTap history), and the document history is untouched by them, as `undo-redo` states.

### D10: The notice, the assets and the content security policy

Each package's `LICENSE` (the OFL text with the copyright line of its font) is copied into `assets/fonts/LICENSE-<family>.txt`; `assets/README.md` gets a row per font (content, license, bundled in the application) and the note that `THIRD_PARTY_NOTICES` carries them. The Vite plugin that emits `THIRD_PARTY_NOTICES` reads the four files and appends a titled block per font after the Fluent Emoji one; `e2e-packaged/notices.spec.ts` checks the four names and the OFL text.

`electron/csp.ts` gains **`font-src 'self'`** — the narrowest directive that lets the page fetch its own woff2 files: no `data:`, no `*`, no origin. Everything else is unchanged. `electron/csp.test.ts` gains a check that `font-src` is exactly `'self'` and keeps the checks on `default-src 'none'` and `script-src`. The web bench is not served with the header, so the same page runs in dev.

### D11: Choices made without a question

Nobody could answer during the run, so these readings of the brief are recorded here:

- **Links keep their own look.** The brief says the color applies to the whole text "links included" and then that a link keeps its look "unless the current spec says otherwise"; `rich-text` says a link is drawn in a link color and underlined, so the link color wins and the text color applies to the rest of the text. The text color is a property of the whole text, not of a selection.
- **The pressed rule of Automatic.** With Automatic, no palette swatch is pressed when the color is absent, even if the color of the kind equals a swatch (Black on a Governance Crew). The Automatic swatch shows the color of the kind.
- **One toolbar for the Post-it and the free text**, with `data-testid="post-it-toolbar"` for both, as the brief names one id.
- **Order in the toolbars.** The two menus come **first** in the open-text toolbar (the brief: "before the marks") and **last** after the icon color in the Base, shape and avatar toolbars.
- **A font list in one column**, each entry a full-width button drawn in its own font; the trigger carries a `type` pictogram and no visible word, so the "no visible text" rules of the toolbars keep holding.
- **A stored unknown font key is not rewritten**: the page draws the system stack and sends nothing unless the user chooses a font; then the chosen key replaces it.
- **No normalization of a color equal to the color of the kind** (D1).
- **A style change is a step of its own, even while editing** (D9).
- **The height of a text that grows its shape is part of the font change** when the page can measure it (D5); while the text is open, the commit does it with the current font.
- **The fit is invalidated globally when a font finishes loading**, not per shape: a fit cache entry that used a fallback is wrong for every shape of that font, and the redraw is one pass.
- **The labels of the two menus** are "Font" / "Police" and "Text color" / "Couleur du texte"; the grid is "Fonts" / "Polices" and "Text colors" / "Couleurs du texte"; Automatic is "Automatic" / "Automatique"; System is "System" / "Système"; the four font names are proper nouns, identical in both languages.
- **The accessible name of the Post-it and free-text toolbar** is "Text options" / "Options du texte".
- **The text toolbar keeps one row.** The two sub-menus come before the marks in the same row, as the brief says, rather than on a second row. A second row made the bar taller than the room above a shape near the top of the board: it then covered the page's command strip and made the language control unreachable. One row keeps the bar above the shape, inside the board, and clear of the commands.
- **The toolbar of an open text is drawn above the commands of the page when it must overlap them.** The spec places it above the shape and inside the board, not clear of the page chrome; the existing scenario of a free text near the top depends on it. The command bar stays in the DOM before the board toolbars, so a toolbar is never unreachable in the normal placement, and the one-row bar clears the command strip in the scenarios of the suite.
- **The avatar toolbar measures the side from one button**, not from its whole row: the row holds the two popovers, whose height changes when they open, and the bar would flip for ever between above and below.

### D12: Shell-dependent parts

**None through the `HostAdapter`.** The fonts are page assets inside `dist/`, served by the `app://` protocol the shell already serves; the two fields travel inside the `.ttufx` bytes the host already moves; no IPC handler, dialog, window, menu entry or preload function changes, and the web build and the desktop shell behave identically. The only shell-side changes are the CSP header of `electron/csp.ts` and the served `THIRD_PARTY_NOTICES` of the Vite build, both covered by `electron/csp.test.ts` and `e2e-packaged/notices.spec.ts`. The file format version stays 1.

## Risks / Trade-offs

- **About 375 KiB of fonts added to the package** → latin woff2 only, no woff, no network; the sizes are recorded above. The installed npm packages are devDependencies and never ship.
- **A measure made before a font is ready** → `loadFonts` is awaited before the first scene; a late face clears the fit cache and redraws; the parity fixtures of the default font are untouched because the system stack is unchanged.
- **A face that cannot be loaded** (a missing, blocked or cut woff2) → `loadFonts` catches the failure instead of rejecting, so the board still opens with the system stack and the text is fitted with it; the `loadingdone` listener refits the text if the face arrives later.
- **A wider font overflows a text that has a stored height** → a font change carries the measured height for a kind whose text grows its shape (D5); a label is cut at its area as before, at a smaller fitted size.
- **Two steps where a user may expect one** (a style choice during an editing session) → the brief allows either; this one keeps the style visible at once and its own undo step, and the reasons are in D9.
- **A menu with a long font list in a short window** → the list scrolls, as the grid of faces and the disc palette do.
- **An explicit color equal to the color of the kind** → stored and drawn; the user chose it, and nothing normalizes it.
- **A `textColor` on a shape with no text, or a `font` on one** → allowed and kept, like `iconFill`; the command only requires the kind to carry text, so the text typed later uses it.
- **Caveat has no italic face** → the browser synthesises the oblique; the family stays Caveat and the drawing and the measure agree.
- **The parity fixtures** → they record inputs, not pixels; the default font path is untouched, so any fixture diff is a regression to explain, not to regenerate.

## Migration Plan

No migration: a document written before this change opens with the system font and Automatic everywhere and no field; a document written after it carries `font` and `textColor` only where a choice was made. An older version ignores the unknown fields when it opens a newer file (serde skips unknown fields) and draws its texts as before; saving from it would drop the two fields, which is the usual forward-compatibility limit of the format. Rolling the code back loses only the fonts and colors, not any shape, member or setting.
