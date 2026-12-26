# Open product questions

Seeds for `/openspec-explore`. Decisions already taken are in `docs/decisions/`; product intent in `docs/prd.md`.

## Candidate capabilities (starting split, to refine)

| Capability | Notes |
|---|---|
| Workspace | Infinite canvas, pan and zoom, several Bases on one canvas |
| unFIX shapes | Base, Turf, 7 Crew types, 10 Forum types, people, Captain and Chair markers |
| Containment and layers | Membership by parent-child, default layering by type, manual override; Base non-overlap with footprint, stop at contact, rigid selection (decided, see 0002) |
| Document settings | Menu of document-level options; first option is the Base non-overlap switch, stored in the file |
| Base marker | Small ring with house and name for a Base inside a Base; detail lives in a separate Base |
| Text and titles | Formatted text blocks and titles |
| Post-it | Formatted text, resize, auto-fit text |
| Images | JPG, PNG, SVG import |
| Connectors | Between post-its first; other shapes TBD |
| Undo/redo | One gesture, one step; text edit versus canvas |
| Document | Open, save, autosave, recent files |
| Export | Selection, frame and PDF (SVG and PNG of the whole canvas are built: decision 0054) |
| Internationalization | fr and en UI, unFIX terms untranslated |
| Desktop shell | Electron (decided, 0017), native Open, Save and Save As in place and menus in fr and en (0018); packaging by electron-builder, unsigned (0019); open: signing, auto-update, file association |
| Online | Online, multi-user web application for live workshops beside the desktop app (decided, 0101); specified by the changes of the batch 2026-12-02 (epic #227) |

## To decide in exploration

- Export: PDF, selection and frame are in the batch 2026-11-05 (`frames`, `presentation-pdf`). SVG and PNG of the whole canvas are built (change `export`, decision 0054).
- Multi-page documents: in, batch 2026-11-05 (`pages-model`, `pages-ui`, `pages-export`).
- Connectors: in, between every element but the small markers, batch 2026-11-05 (`connectors-model` to `connector-label`).
- How Captain and Chair markers are represented and attached to Crews and Forums.
- People avatars (rule H1, `unfix/17-regles-implicites.md`), what is **answered** (change `avatar-smileys`, decision 0015): the default set is Fluent Emoji Flat (bundled, 125 faces, confirmed by the owner on 2026-10-21); the lead marker is a grey disc with a double ring, with no limit on the number of Leads; the name is plain text under the disc. Robots for AI agents are **answered** (change `robot-avatars`, decision 0058): twelve robots drawn for the project under the license of the project code, the third avatar tile creates a Robot avatar, the face grid has a People tab and an AI tab; the non-human smileys (alien, ghost, monkeys, cats) stay in People, the robot names are written by the editor and not reviewed by the owner. What **stays open**: photos and any image (round crop, how the lead marker surrounds a photo, whether photos in a file are embedded, stripped on export or referenced: they are personal data), a colored disc, the French face names to review, and copy and paste of an avatar (P4).
- Document settings: in-app menu or native shell menu (the latter goes through the `HostAdapter`)? (Undo history: answered, a setting is not an undo step, see below.)
- Base marker: linked to its detailed Base by identity or only by name? Does its outline carry the Base type? Navigation by click (later idea).
- Base non-overlap: should contact leave a visible margin? The spike stops at exact contact (0.25 micro-pixel short). See below for what a stopped gesture does.
- Criteria for the parent Base when the rule is disabled (most avatars, then most surface): to test on the prototype.
- Performance target: expected number of shapes per canvas. A baseline exists (10 Bases, 200 shapes, dragging stays at display refresh; the engaged clamp peaks at about one frame, see 0008).
- Accessibility level.
- Success criteria and the time budget for the reference diagram.
- Code license (MIT or Apache-2.0) and when to make the repository public.

## Answered by the spike (`docs/decisions/0008-tldraw-spike-findings.md`)

- Setting changes are not undo steps: verified, and the scenario fails if the write is recorded.
- Stopped gestures: the Base stays at contact, no message, no sliding along the edge; it follows the pointer again as soon as the pointer retreats.
- Members follow a Base resize: each keeps its size and the relative position of its center. This was an assumption of the spike design (the PRD only says the Base "carries" its members) and it is what the running prototype does: to confirm by the owner.
- Layering by type, manual override, overhanging members visible and selectable: work on the engine with the mechanisms of 0008.
- Post-it auto-fit: derived, 8 to 72 px, no flicker.

## New questions from the spike

- Contact tolerance: is touching without overlap acceptable, and with what margin? (Refines the question above.)
- A Base that already overlaps another when the rule is re-enabled: the spike lets a pair that overlaps at the start of a gesture move freely, so the user can always move Bases apart, and re-enabling moves nothing. Should a gesture be blocked instead, or allowed only while it does not worsen the overlap? No scenario covers it.
- A member dragged out of Base A across Base B stops at contact until it is re-parented to B at drop. Acceptable, or should the pointer position decide earlier?
- Placement of pasted or duplicated content that would overlap: **answered** (change `selection-clipboard`, decision 0016). A duplicate lands 24 units right and down; a paste puts the center of the group under the pointer; when the rule is on and the group holds a Base, it is pushed beside the Bases it would overlap as one rigid body, like a created Base. What stays open: pasting twice with the pointer in the same place puts the second group on the first (Bases are pushed beside by the rule, other shapes stack), to review with the owner once used; wrap mode of the rectangle (select only what it fully contains), Select all (Cmd/Ctrl+A) and Alt-drag to clone are not built.
- Keyboard nudge and rotation of a Base are covered by the same mechanism but have no scenario; to specify when the shapes are real.
- Undo skips selection-only steps and redo accepts Ctrl+Y: both are overrides of the engine's defaults, to confirm.
- Persistence stand-in: the spike keeps the document in the browser's local storage so that "reopened" is testable; real open and save go through the `HostAdapter` in a later change.

## Answered by the core spike (`docs/decisions/0011-core-spike-findings.md`)

- Architecture B holds: the Rust core compiled to WASM with a TypeScript page drawing SVG meets the fluidity limit on Chromium and WebKit, and native and WASM results are bit-identical on replayed sessions.
- The Base non-overlap rule, set as a gesture rule (not a store hook), needs none of the three engine workarounds of 0008; undo, selection steps and Ctrl+Y are plain behavior.
- Selection, camera and the setting are not undo steps because they are not records, not because a rule skips them.

## New questions from the core spike

- Fluidity limit proposed in the spec (8 ms at p95 per move, median frame within 10 % of idle): keep, or change?
- Clamp compute margin (about 2x after the adaptive bisection): which lever next (reuse of the last separating axis, coarser polygons far from contact, WASM SIMD)?
- Delta size for a Base with hundreds of members, and whether to batch one call per animation frame.
- Safari pinch (gesture events) and WASM in WKWebView and WebKitGTK: covered by the packaged-app smoke test of the shell.
- Keep the spike core as the seed of the scaffold, or discard it (design D11 of `core-spike`).

## Answered by foundations (`docs/decisions/0012-file-format-and-layering.md`)

- Document format: one ZIP archive, extension `.ttufx`, with a manifest (format version, application version, dates, optional author and title), `document.json`, a generated README and an `assets/` folder; a version greater than the one known is refused. Saves are repeatable.
- Images in files: embedded in the one file, stored once each under the SHA-256 of their content. Photos are therefore in the file; whether they are stripped on export belongs to the export change.
- Created Bases are placed beside the Bases they would overlap, with a padding of 16 document units, pushed along the line from the center of the overlapped footprint to the click; other shapes may overlap a Base; dragging still stops at exact contact.
- Creation: a palette arms a tool, one click places one shape at the default size of its kind and disarms the tool; Delete and Backspace delete the selection without confirmation; each is one undo step, arming is not.
- Shape ids come from a counter stored in the document; a reopened document carries on from it.
- Interface language: French or English from the host locale, switchable, not remembered; unFIX terms stay in English.

## Answered after foundations (owner, 2026-10-19)

- WASM size (686 KB, 243 KB gzip): fine for the product.
- The Turf stays as the third kind.
- EXIF metadata of photos: removed on import. Whether to make it a choice is a preference, see `docs/ux-optimisations.md`.
- Open warns about unsaved changes: no. Open should open a new window, so the current document is never replaced and no warning is needed (shell work, see `docs/ux-optimisations.md`).
- The language is remembered in the document (later, see `docs/ux-optimisations.md`).
- Author and title are edited in the document properties (later, see `docs/ux-optimisations.md`).
- Browser saves cannot overwrite in place; the desktop shell does it behind the same `HostAdapter` (0018).

## Still open from foundations

- A created Base cannot settle when it lands between two Bases that are too close for it: see the placement rule in `docs/ux-optimisations.md`, which replaces the fallback.

## Answered by rich-post-it (`docs/decisions/0013-rich-text-and-edit-mode.md`)

- Post-it below the minimum font size: the post-it grows in height so that the text fits at 8 px, and it never shrinks back by itself.
- Start-up select-all: no guard needed in our own shapes. Focus is given in the task that mounts the editor, with no timer and no select-all, and typing right after creation or after Enter loses no character on either engine.
- Rich text on this architecture: TipTap in a DOM overlay placed from the camera, the font size computed in the view, and the text measure handed to the core as data in the recorded inputs, not through a callback, so replays need no browser and no font.
- Text format: a string inspired by Markdown, owned by the core (`::center::` first on the line, `++x++` underline, flat bullets), read without ever failing.

## New questions from rich-post-it

- Should a post-it shrink back when text is erased? Today it never does; the user resizes it.
- Resize of the other kinds (Base, Crew bar, Turf): a Base needs the non-overlap clamp to learn the resize, and its members need a rule. Not built. (Answered by `base-resize` below.)
- Rotation and flip, resize of several shapes at once: out of this change.
- Post-it colors, fonts and a free text shape: not built; the post-it fill and border are a placeholder.
- Copy and paste of rich text, nested and numbered lists, export of text: not built.
- The editor adds 388 kB (123 kB gzip) to the page: load it when a post-it is first opened, or keep it in the main bundle?
- The manual check of input methods (dead keys, Japanese and Chinese composition) is to be done by the owner on macOS (decision 0013).
- The format choices (`++x++` underline, `*x*` italic, the fixed order of marks, flat bullets, clamp instead of flip, toolbar for the whole session) were confirmed by the owner on 2026-10-20.

## Answered by unfix-shapes-icon-toolbar (`docs/decisions/0014-unfix-shapes-and-icon-toolbar.md`)

- Palette: a side panel of icon tiles grouped by family (Base, Forum, Turf, Crew, Post-it), in its own column to the left of the board. No visible text in the toolbar; the names are tooltips and accessible names.
- Resize of the other kinds: Crews, Forums and the Turf are resizable (minimum 40 by 40, a label never raises it); a resized member stops at contact with another Base under a document setting of its own, independent of the Base rule. The Base is not resizable (answered by `base-resize` below).
- A label never changes the size of its shape; only the Post-it grows to its text.

## New questions from unfix-shapes-icon-toolbar

- Forum formats: the kit also draws a horizontal (278 x 64) and a square (143 x 156) Forum. Only the tall one (143 x 226) is the default; the others are reachable by resize. Should they be separate tiles?
- French names: they follow the French cards (Base *fortement alignée*, Forum *régional*, Crew *chaîne de valeur*, Forum *expérience utilisateur* for Customer Journey). To confirm, and the Business Model Forum keeps its English title.
- The rims of the six Forum types that the kit does not draw are an editor choice (level I): to confirm.
- Default alignment of labels (left on the three horizontal bars, centered elsewhere) is a guess read on the kit images: to try on screen.
- Base resize: the kit offers three sizes. A resizable Base needs a rule for its members. (Answered: `base-resize`, decision 0022.)
- Should the three switches (Base rule, member resize rule, member scaling) become one document settings menu, as the PRD plans?
- Pictograms, icon sizes, label font range and dash patterns are placeholders to adjust on screen before the first public release.
- A press on a palette tile that is already pressed does not disarm it (see `docs/ux-optimisations.md`).

## Deferred cleanups (owner, 2026-10-20)

- Kind keys: `base` (Fully Integrated Base) and `crewBar` (Value Stream Crew) keep their first names while the new kinds get descriptive keys (`crewGovernance`, `baseStronglyAligned`...). Rename them to explicit keys (`baseFullyIntegrated`, `crewValueStream`) at a convenient moment. No file compatibility is needed (nobody uses the application and no file has been saved), so the cost is only the e2e tests, helpers and parity fixtures that name them, to regenerate on purpose (`UPDATE_FIXTURES=1`). Not urgent; decided in the change `unfix-shapes-icon-toolbar` (design D2).

## Answered by the electron spike (`docs/decisions/0017-electron-shell-findings.md`)

- The shell is Electron, one Chromium on the three systems, pinned exactly and bumped by hand; WebKit and Safari are out. The web build stays a bench (`npm run dev`, the main Playwright suite on Chromium), not a deliverable. Amended by the online mode (0101, 2026-12-02): the web build becomes a deliverable, the online product, and a smoke suite also runs on Firefox and WebKit (Safari).
- A custom application menu keeps the board working: `copy`, `cut` and `paste` reach the page from the Edit roles, the keys Cmd+Z, Cmd+Shift+Z, Ctrl+Y, Cmd+D, Cmd+S and Cmd+O reach the page's own handler first (so no command runs twice), and a menu click presses the same key. No page change was needed.
- `file://` cannot start the editor (absolute asset addresses, then a `fetch` of the WASM); a privileged `app://` protocol under a strict CSP does.
- Linux CI starts Electron under `xvfb` on the hosted Ubuntu image without any sandbox workaround.

## New questions from the electron spike

- How should a menu command reach the page in `electron-shell`: keep the key injection of the seed (no page change, same effect as the keyboard, coupled to the page's key bindings) or a command channel to a `gateway.command(name)`? Recommendation in 0017: keys for undo, redo, duplicate, save and open; the channel for commands with no key.
- Native Open and Save in place (a path or handle in `HostFile`), "Save As", and recent files: in scope of `electron-shell`; the shape of the data is open.
- Menu labels and accelerators must follow the language of the host: fr and en dictionaries for the menu, and who owns them (the page's `src/i18n/` cannot be imported by the shell).
- Auto-update: out of scope for now; needs signed builds on macOS and Windows first.
- Signing: builds are unsigned for now (macOS Gatekeeper and Windows SmartScreen warnings, documented in the README, answered by 0019).
- The CSP still allows `style-src 'unsafe-inline'` (the page writes style attributes and style elements); removing it needs a page change.
- Windows was not measured (accelerators, `Ctrl+Y`, path handling): the packaged smoke runs on Windows at every dry run; real keys and Save over an open file are the owner's checks (0019).
- The owner's checks on a Mac listed in 0017 (real keys, trackpad pinch and pan, input methods, copy to and from other applications).

## Answered by the electron shell (`docs/decisions/0018-desktop-host-and-file-in-place.md`)

- Menu commands reach the page as key presses; no `gateway.command` channel (the preload channel was removed, it returns with the first command that has no key). Answered by 0059: the language entry of the View menu is that command, carried by a closed typed channel (`HostAdapter.onCommand`, `BoardGateway.command`).
- Save and Save As in place: the shell keeps the file of each window and the page holds an opaque reference; the menu and the page follow the host locale, the menu from two small tables in `electron/`.

## New questions from the electron shell

- Auto-update: out of scope; it needs signed builds on macOS and Windows first, and the owner chose unsigned builds for now.
- Language of the menu: it follows the host, not the language control of the focused window. Following the page would need the preload to tell main the language and a menu rebuilt on window focus. Revisit if users change the page language often.
- Application lifecycle on macOS (answered by 0019: kept, revisit with file association): the app quits when the last window closes, on every system. The macOS convention keeps the app alive with no window, a "New" command and a dock click that opens a blank window. Decided in 0019.
- The same file open in two windows: last save wins, silently. Options: focus the window that already has the file, or warn on Save when the file changed on disk.
- Unsaved changes: closing a window and opening a file ask nothing, and there is no dirty marker (the title does not show unsaved work). To decide with the first user feedback.
- Recent files and double click on a `.ttufx` (file association, needs packaging).

## New questions from desktop packaging (`docs/decisions/0019-desktop-packaging.md`)

- Signing and notarization: a paid Apple Developer account and a Windows certificate (or a signing service) would remove the Gatekeeper and SmartScreen warnings; the owner chose unsigned builds for now.
- Auto-update: needs signed builds first; electron-builder can write the update metadata (`latest-*.yml`), which is switched off for now.
- File association and double click on a `.ttufx`, and the macOS lifecycle with it (stay alive with no window, "New", open with no window): need main-process file opening.
- Electron fuses hardening (needs a way to keep testing the package), Dependabot or Renovate for Electron, electron-builder and the actions.
- Before a public release: the product name `TimeToUnfix` (a third party's mark) and the app id are placeholders; the repository is private, so a Release is visible to collaborators only (0004).
- A macOS Intel package is built but never launched in CI; Windows ARM and Linux ARM are not built.

## Answered by base-resize (`docs/decisions/0022-base-resize.md`)

- A Base resize, and its members: every Base of the four types is resizable through the generic mechanism (minimum 40 by 40, no circle lock, the house keeps its size and anchor). Its members scale with the same factors as the Base box, positions taken relative to the box before the gesture; an avatar keeps its size and only its center follows; a member never goes below the minimum of its kind and keeps its scaled center. The whole gesture is one undo step and Escape restores all of it.
- The Base non-overlap rule learned the resize: while it is on, a Base stops at exact contact with the footprint of another Base, computed after the members are scaled, with no message and no sliding, and follows the pointer again when it moves back. A pair that already overlaps at the start of the gesture is exempt, as for the two other clamps.
- The member rule became a third document setting of its own: "scale members with the Base", on by default, saved in `document.json` as `scaleMembers` and read as on when a file does not hold it. It has its own toolbar switch, after the member resize switch, with the `link` and `unlink` pictograms, and it is not an undo step.
- A press on the edge midpoint of a selected Base resizes it: the eight handles sit on the box of the ellipse, the handle wins over the shape, as for every resizable kind. Moving a Base means pressing its outline between the handles.

## New questions from base-resize

- A member floored at its minimum keeps following by its center and may leave the outline of a Base shrunk below it. Acceptable, or should the Base stop instead?
- Should Shift on a corner keep the ratio of each member as well as that of the Base? Today the ratio lock applies to the Base box and the members take its two factors.
- Should a Base resize snap to the three sizes of the kit (the palette's default size plus the two smaller ones)?
- The member scaling has no keyboard entry and no per-member opt-out; both would be new commands.

## Deferred (owner, 2026-10-25)

- The lasso does not feel right yet and will be reworked in a later change. Until then its performance test is disabled: `Lasso at baseline size` in `e2e/fluidity.spec.ts` is a `test.fixme` (the 8 ms budget of a pointer move, measured in `docs/decisions/0016-selection-and-clipboard.md`, is not enforced). It failed in the `groups` pull request (p95 8.2 ms, median 3.4 ms, against 2.4-4.8 ms and 1.3-1.7 ms on `main`) because the group data computed at every delta of a region gesture doubled the cost. The lasso rework should win that time back, then turn the test on again. The other fluidity tests (free drag, obstacle, zoom, resizes) stay enforced.
- The packaged test `The font notices are in the package` (`e2e-packaged/notices.spec.ts`) is removed (owner, 2026-12-19): it expected 4 SIL OFL notices and the package carries 6 since more fonts were bundled. Restore it once the shipped font notices are recounted: #369.

## Answered by the batch plan (owner, 2026-10-26)

The UI batch 2026-10-26 (epic #90, 25 changes) settles the following. The details are in the issue briefs and, once archived, in the decisions and specs of each change.

- **Containment is nested.** Base, Turf, Crews and Forums are containers; what lies inside follows the topmost container under its center. This replaces the parent rule of the spike ("the Base holding the most avatars, then the most surface") and answers the placement of a copy of an avatar inside a Crew (P3). Post-its stay free; free texts and images are contained. Change `nested-containment`.
- **Document language.** The language is a property of the document (saved in the file); the interface, the Electron menu, the legend and the cards follow it. Change `document-language`.
- **Document settings menu.** The switches stay as buttons, in the right group of the top bar (display and behavior); the left group holds the file commands. No settings dialog. Title, author and a free description go in a Properties dialog. Change `top-bar-split`, `document-properties`.
- **Export**: SVG and PNG of the whole drawing, with scale, background and grid choices saved in the document. PDF, selection and frames come later. Change `export`.
- **Images** (JPEG, PNG, SVG) are imported by a button, drag and drop and paste; metadata is always stripped (no preference). Change `image-import`, `paste-external`.
- **Annotations**: Investment Horizon stars, lifecycle badges (numbered without limit) and Teaming Options, one tile each with the type changed in a toolbar; an automatic legend in the document language. Changes `investment-stars`, `lifecycle-badges`, `teaming-options`, `legend`.
- **Base marker**: a Base smaller than 96 by 96 units is drawn as a ring with a house and its name below, behaves like an avatar (contained, not a Base for the non-overlap rule), no link to a detailed Base. Change `base-marker`.
- **Turf types**: the four unFIX Turf types, with the same toolbar mechanism as the Bases. Change `palette-reorg`.
- **Cards**: the official cards are bundled (decision 0027), added from a dialog of the Facilitation tools group (a card or a whole deck), each with a banner that carries the attribution. Change `unfix-cards`, decision 0055. To confirm with the owner: the box of a card is 200 by 214 (picture 200 by 200 plus the strip) and not 200 by 200; the credit of the cards links to `https://unfix.com/` (no official download address is known); the blank role cards have no French picture and show the English one; the rights of the cards are to be reviewed before the repository goes public (0027).
- **Rotation** of free texts and post-its only (the norm carries meaning in orientation). Change `rotation`.
- **Shift is the rectangle** (additive), **Control the lasso**, **Alt-drag duplicates**; select all, arrow-key nudge and offset repeated pastes. Changes `selection-modifiers`, `keyboard-edit`.
- **Window and files**: one window per file, a modified marker and a close confirmation, recent files, file association, the macOS lifecycle (the app stays alive with no window). The menu follows the language of the document. Changes `window-lifecycle`, `file-association`.
- **Kept as they are**: contact of Bases without margin; a pair that already overlaps stays free; a member dragged alone stops at contact; a Post-it does not shrink; the extra Forum formats stay reachable by resize; Shift on a corner keeps the ratio of the container only; no snap to the three kit sizes; no keyboard entry for member scaling.
- **Performance**: the 8 ms budget on the baseline document stays; a 1000-shape measure is reported, not enforced.
- **Accessibility**: toolbars, dialogs and palettes operable with the keyboard, visible focus, accessible names, WCAG AA contrast of the interface; the board content is not exposed to screen readers.
- **Acceptance**: the owner rebuilds `unfix/images/modele-complet-base.png` from scratch in about 20 minutes and notes every irritant. Not automated.

## Deferred (owner, 2026-10-26)

- **Avatar photos** are treated later, ideally inside a team management feature (people, teams, roles), not as a shape on their own.
- **Presentations**: prepare presentations in the tool by chaining views of the board (the export then offers a selection or a frame, and PDF).
- Role attributes, participation levels, time commitments and role assignment (`unfix/08-roles-et-participation.md`), League and Crowd levels (`unfix/06-mise-a-l-echelle.md`): not in that batch. Connectors and several pages per document came into the batch 2026-11-05 (see the section at the end).
- Signing and notarization, auto-update, the CSP `unsafe-inline`, Electron fuses, Dependabot, the public status of the repository, the product name and app id, the placeholder pictograms, numbered and nested lists, and rich text pasted between texts.
- French names of the avatar faces and the unFIX kinds: reviewed by the owner in use.
- The lasso is left as it is (performance test still `test.fixme`).

## Closed by the owner after the UI batch (owner, 2026-11-04)

The UI batch 2026-10-26 (epic #90) is finished and the owner accepted every decision the agents took on their reading of the briefs, listed in the batch report. Small adjustments come in the next batch.

- **Accepted as built**: `base-marker` (a marker when the width OR the height is under 96); `window-lifecycle` (opening a file never reuses the blank window); `document-language` (the menu follows the front window); the narrow window widths (580, then 620 px for the one-row top bar); `investment-stars` (28 by 28, "Disruption"); `teaming-options` (cards drawn as shapes, "Équipe", white circle, 4 dots); `image-import` (a drop lands at the pointer, `quick-xml`, Exif orientation lost); `paste-external` (picture before text, HTML without plain text pastes nothing, plain space in "10 000"); `export` (Cmd/Ctrl+Shift+X, menu entry always enabled, SVG by default, oversize PNG refused, system font not embedded, text as `foreignObject`); `unfix-cards` (box 200 by 214, docked dialog, system font in the banner, blank role cards without a French picture, credit link on the home page, +40.5 MB).
- **Acceptance test done**: the owner rebuilt the reference diagram from scratch; it went well (2026-11-04).
- **Not testable by the owner**: Windows (shortcuts, `Ctrl+Y`, paths, double click after a per-user install). A known limit, covered by the packaged smoke on the Windows runner only.
- **Brought into the next batch**: connectors and shapes, several pages per document, presentation mode (its own epic), and the list of the owner's requests of 2026-11-04.

## Answered by the batch plan 2026-11-05 (owner, 2026-11-04)

The UI batch 2026-11-05 (epic #153, 27 changes in six blocks) settles the following; the details are in the issue briefs (#126 to #152) and, once archived, in the decisions and specs of each change.

- **Product name**: TimeToUnfix everywhere; on macOS the application stays alive with no window but is always named TimeToUnfix (`app-name`). **Icon**: the bars over the Base (option C of the owner's review), original artwork (`app-icon`).
- **Palette**: one shared palette of twelve hues in a strong and a light tone, plus black, grey and white, validated on 2026-11-04 (`colors-palette`).
- **Stacking**: one free stack of every non-unFIX element above all unFIX elements, reorderable with Bring to front, Bring forward, Send backward, Send to back; **shadows** fixed and identical on every element; images and cards rotate (`stacking-order`, `image-shadow-rotation`).
- **Free shapes** (oval, rectangle, diamond, triangle) with a style bar, and **connectors** between every element but the small markers: round connection handles outside the sides, snapping, live following, right angle by default, curve and straight, arrowheads, a text captive to the line. The norm's "no arrows" (V9) is assumed as an outside annotation layer (`shapes-core`, `shape-style`, `connectors-*`).
- **Pages**: tldraw-like selector, one history for the document, v1 files migrated to one page (`pages-*`). **Presentation**: frames (16:9 or 4:3) in one sequence across pages, full screen, animated or cut transition, laser, a highlighter that lasts until the end of the presentation, PDF through Chromium's printing (`frames`, `presentation-*`).
- **Text**: vertical alignment, strikethrough and links, paste of HTML and Markdown keeps what Markdown can express, tables flattened (`text-vertical-align`, `text-marks`, `paste-markdown`).
- **Interface**: palette order (Bases and Turfs, Crews, Forums, Avatars, Annotations, facilitation tools, Shapes), Help in the file bar, behavior settings in one unfolding button, the language in the View menu and the Properties dialog, English by default, a Strongly Aligned Base in a blank window (`palette-order`, `top-bar-tidy`, `language-menu`, `new-document-defaults`).
- **Still deferred**: avatar photos and team management, role attributes and participation levels, League and Crowd, numbered and nested lists, signing and auto-update, the lasso rework.

## Answered by the online batch plan (owner, 2026-12-02)

The batch `Batch 2026-12-02 (online)` (epic #227, issue #231) settles the following; the record is `docs/decisions/0101-online-mode.md`.

- **Online or not**: TimeToUnfix becomes also an online, multi-user web application for live workshops, beside the desktop app, on one engine; Electron does not open online documents in this batch (0101).
- **Conflict model**: a Rust server orders, validates, relays and persists per-shape operations, last writer wins per shape, a selection lock on a text being edited; no CRDT, no editor on the server (0101).
- **Participant target**: live, facilitated workshops, up to 20 participants on one board (0101).
- **Offline**: no offline editing online; the board turns read-only with a "reconnecting" banner (0101).
- **Roles**: owners (several per document, equal rights), guests by link with a name only, readers by link, read-only; no editor role; undo touches only one's own gestures (0101).
- **Authentication**: owners only, OpenID Connect with Google and Microsoft, a whitelist in the server's configuration file; no Apple sign-in, no e-mail and password (0101).
- **Browsers and Safari**: Chromium main target, a smoke suite on Firefox and WebKit (Safari); the web build becomes a deliverable (0101, amending 0017).
- **Devices**: phones join and follow; tablets also do basic editing by touch (0101).
- **Hosting**: one small server, Docker Compose behind Caddy, a full host name with a short name redirecting to it, the server container capped at 2 vCPU and 2 GB; compute in the browsers, every limit in the server's configuration file (0101).

## Opened by the online batch

To be answered by the later changes of the batch or by the owner.

- What limits does the server's configuration file hold (documents per owner, size of a document and of an image, guests per board beyond 20), and with which default values?
- How long are an online document, its images and its guest names kept, and what privacy notice do owners and guests see (guest names are personal data)?
- How is a guest or reader link revoked or renewed?
- How does a document move between the two products (a local `.ttufx` uploaded online, an online document saved as a `.ttufx`)?
- Later: should Electron open online documents, should the MCP live mode work on online documents, and should Apple sign-in come?

## Raised by the collaboration spike (decision 0102)

- Bandwidth, not CPU, is what grows with the participants: the fan-out is quadratic (20 participants dragging without pause make the server send 2.6 MB/s). Measure it on the production server, from where its users are (a request to its operator, decision 0142); patches or `permessage-deflate` only if it matters.
- Persistence rhythm: a snapshot of the board a few seconds after the last change and when the last participant leaves (proposed 5 s, a configuration value). To confirm with the persistence change.
- Two participants dragging two Bases at once can leave them overlapping (remote records skip the rules). Does the selection lock cover drags, or only texts being edited?
- Groups and pages are not synchronised by the spike; their ids need the participant prefix too.
