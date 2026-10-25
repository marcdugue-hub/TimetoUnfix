# Proposal

## Why

Every text of a shape is drawn in the one system font and in the colour of its kind. The owner wants four more fonts, a colour for the text that can differ from the colour of the kind, and both choices reachable from every toolbar that already offers the icon colour, including while a text is being edited and when the name of an avatar is written. The brief is issue #52 and its decisions are followed exactly.

## What Changes

- Four open fonts under the SIL OFL, **bundled in the application** through the `@fontsource/*` packages, latin subset, weights 400 and 700 and the italics that exist: **Inter** (sans), **Lora** (serif), **Caveat** (handwriting) and **JetBrains Mono** (mono). Nothing is loaded from the network; the Electron content security policy gains the narrowest `font-src` the fonts need. The OFL notice of the four fonts joins `THIRD_PARTY_NOTICES`, and `assets/README.md` gets a row.
- The system font stays the **default**, listed first as "System" / "Système". One font per shape, in an optional `font` field written only when set: `inter`, `lora`, `caveat`, `jetbrains-mono`; absent means the system font. A key the page does not know is drawn in the system font and kept as it is. The text format of `rich-text` does not change.
- The font reaches every shape that carries text: the labels of Base, Turf, Crew and Forum, the Post-it, the free text and the name of an avatar. Headings keep their relative sizes.
- The **measure and the fit** follow the font: the fonts are loaded before the first measure, a fit is redone when a font finishes loading, and the cache of measures is keyed by the font. The fit is handed to the core as data, as today.
- An optional `textColor` field, a hex colour of the palette, written only when set. Absent means **Automatic**, the colour of the kind (the white label of the Facilitation and Capability Crews, black otherwise, `#1f1f1f` for the free text). The twelve swatches of `shape-toolbar` are reused through the same `ColorMenu` component and constant table, with an extra first **Automatic** swatch (fr "Automatique"). The colour applies to the whole text of the shape; a link keeps its own colour and underline, as `rich-text` states.
- Two sub-menus, **Font** and **Text colour**, in the toolbar shown while a text is edited (before the marks), in the Base toolbar, in the shape toolbar of `icon-discs`, in the avatar toolbar, and in a new toolbar for a single selected Post-it or free text (`post-it-toolbar`). The font sub-menu is a popover list whose entries are drawn in their own font.
- While the name of an avatar is edited, the text bar is shown with **only** these two sub-menus, and the avatar toolbar stays hidden.
- Choosing a font or a colour applies at once and shows live in the editor. Each choice is one undo step; choosing the current value adds none; a choice made during an edit session is its own step and leaves the session consistent.
- Names, strings and notices in French and English; scenarios in `text-style` and in the capabilities it touches; the parity fixtures with the default font do not change.

## Capabilities

### New Capabilities

- `text-style`: the four bundled fonts and the system default, one font per shape, the font sub-menu and its entries drawn in their own font, the text colour among the palette and Automatic, the way the measure and the fit follow the font, and the two optional fields of a shape.

### Modified Capabilities

- `rich-text`: the toolbar while editing holds the Font and Text colour sub-menus before the marks, and choosing one shows at once in the open text.
- `post-it`: a single selected Post-it shows a text toolbar with the two sub-menus; the fitted text follows the font and the colour.
- `free-text`: a single selected free text shows the same text toolbar; its text colour replaces the fixed dark grey and its fit follows the font.
- `shape-icons`: the label of a Base, a Turf, a Crew and a Forum takes the font and the text colour of the shape, Automatic being the colour of the kind.
- `avatars`: the name takes the font and the text colour, the avatar toolbar gains the two sub-menus, and the bar of a name open for editing holds only them.
- `base-toolbar`: the Base toolbar holds the font and text colour sub-menus after the icon colour.
- `shape-toolbar`: the shape toolbar holds the icon colour, the font and the text colour.
- `document-file`: the optional `font` and `textColor` fields of a shape.
- `clipboard`: a duplicate, a copy and a paste keep the font and the text colour.
- `undo-redo`: a change of font or of text colour is one undo step, its own step when it is made during an edit session.
- `desktop-packaging`: the four fonts ship in the package, the OFL notices of the fonts are in `THIRD_PARTY_NOTICES`, and the packaged app draws them with nothing from the network.

## Impact

- **Dependencies**: `@fontsource/inter`, `@fontsource/lora`, `@fontsource/caveat` and `@fontsource/jetbrains-mono` as devDependencies; the page imports the latin woff2 files so that Vite emits them into `dist/`. About 375 KiB of woff2 at the sizes recorded in `design.md`.
- **Assets**: the four OFL license texts under `assets/fonts/`, a row in `assets/README.md`, the four notices in the `THIRD_PARTY_NOTICES` the build emits, and one interface pictogram (`ui-text-font`) with its row in `assets/pictos/README.md`.
- **Model**: `crates/board-model`: `font` and `text_color`, optional, written only when set; no new definition field and no format bump (stays 1).
- **Core**: `crates/board-core`: two inputs, `setFont` (with the measured height the page hands over, for a kind whose text grows its shape) and `setTextColor`, one history entry each; the measure bookkeeping of the drawn name includes the font. No rule reads the colour; the font is read by the measure bookkeeping and the model only.
- **Binding and file**: `crates/board-wasm` gains the generated TypeScript fields; the `.ttufx` codec serializes the shape as it is, so the fields travel with no code of their own and the clipboard fragment carries them.
- **Page**: `src/app/text/fonts.ts` and `fonts.css` (catalogue, loading), `measure.ts`, `fit.ts`, `layout.ts` (font in the fits and in the cache), `scene.ts` (family and colour of the drawn text), `overlay.ts` (live restyle and refit), a new `FontMenu.tsx`, the extended `ColorMenu.tsx`, `TextToolbar.tsx`, `BaseToolbar.tsx`, `ShapeToolbar.tsx`, `AvatarToolbar.tsx`, a new `PostItToolbar.tsx`, `gateway.ts` (sessions, commands, font loading) and `BoardPage.tsx`.
- **Shell**: `electron/csp.ts` gains `font-src 'self'` and `electron/csp.test.ts` checks it; the package (`electron-builder.yml`, unchanged) ships the woff2 inside `dist/` and the notice; the packaged smoke must still start.
- **No change** to the `HostAdapter`, the IPC handlers, the preload, the file format version or the parity fixtures.
