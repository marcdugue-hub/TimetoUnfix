# Tasks

Order: tests first for every scenario (Playwright for what the user does, Rust or Vitest for what needs no browser), see them fail, then implement. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/avatar-smileys` (tell the user when creating it).

## 1. Branch and groundwork

- [x] 1.1 Create the branch `change/avatar-smileys` from `main` and tell the user; verify with `git branch --show-current`.
- [x] 1.2 Add `e2e/avatars.spec.ts` with a helper to create an avatar through the tile and read its drawn face and role (`data-face`, `data-role`); verify it runs and every test of the next groups is listed as failing.
- [x] 1.3 Check that the owner confirmed the Fluent Emoji point of `assets/README.md` and the French face names (design D5, D8); if not, ask before group 8 and note the answer in the decision.

## 2. Model (`board-model`, data only)

- [x] 2.1 Rust tests first in `definitions.rs` and `lib.rs`: the table has 24 rows; the `avatar` row is a Member, an ellipse, layer 80, 40 by 40, no icon, no resize (the definition has no `resize` part), family `person`; its text is plain, below the shape (gap 4, width 96), font 12, black, not growing; `Shape` with an `avatar` reads and writes (`lead` written only when true, no `avatar` key for another shape, a document with no avatar is unchanged); verify `cargo test -p board-model` fails.
- [x] 2.2 Add `Avatar`, `Shape.avatar`, `AvatarSpec`, `ShapeDef.avatar`, `Family::Person`, `TextSpec.placement` and `TextSpec.plain`, and the `avatar` row; fix the existing rows and tests for the new fields; verify `cargo test -p board-model` and `npm run lint:rust` pass.
- [x] 2.3 Verify `crates/board-core/tests/layering.rs` and `src/layering.test.ts` still pass (data only in the model).

## 3. Core (`board-core`)

- [x] 3.1 Rust tests first (`crates/board-core/tests/avatars.rs`): creating an avatar gives the default face, Member, no text, the parent Base by center, a place in the paint order after every Crew and before a post-it; `SetAvatarFace` and `SetAvatarLead` change the only selected avatar in one history entry, do nothing for another face-equal value, a non-avatar or a selection of two; `EditSelection` opens the text of the only selected shape; `DeleteSelection` deletes like the key; an empty or unchanged name adds no entry; verify they fail.
- [x] 3.2 Add the four inputs and their handling (reuse `Op::Modify` and the removal op; `EditSelection` and `DeleteSelection` share the code of Enter and Delete); set the `Avatar` at creation from the definition; verify `npm run test:core` passes.
- [x] 3.3 Rust test then code: an avatar sticking out of its Base counts in the footprint (the disc only, with or without a name), and moving it stops at another Base like a Crew (design D7); verify with `cargo test`.
- [x] 3.4 Rust tests first for `TextExtent` (design D10): a seeded document, a committed name, an undo and a redo that change a name list the avatar in `Delta.measure` once; the reply stops the listing and is not an undo step, not in the history and not in the saved document; a reply for an unknown shape, for another text or for a kind that does not ask is ignored; a changed text, a deleted shape and a replaced document drop the extent; then add `Input::TextExtent`, `Delta.measure` and the transient `extents`; verify `cargo test` fails then passes.
- [x] 3.5 Rust tests first for the hit test (design D4, D10): an avatar with no text, a named avatar with no extent yet, and an emptied name are hit on the disc only; with an extent it is also hit on the box of the name (centered under the disc, 4 under it, as wide and high as the extent) and not beside it; a kind whose text is `Inside` gets no extra area; then add the rule to the hit test from the definition; verify `cargo test` passes and the five older fixtures replay unchanged.
- [x] 3.6 Regenerate the bindings (`npm run build:core`) and verify the generated types hold `Avatar`, the new inputs (including `TextExtent`), `Delta.measure` and `Family`.

## 4. The avatar on the board

- [x] 4.1 Playwright tests first for "An avatar is a member shape with a smiley" (all eight scenarios, including no resize handle, no resize by a drag on the edge, and nothing changes the size) and "An avatar is drawn as a smiley on a disc" (all twelve scenarios, including the hit on the name, a click beside a short name, a longer name, a name read from a file, an undone name and the zoom); verify they fail.
- [x] 4.2 Add the face loader (`import.meta.glob` of `assets/avatars/smyley/flat/*.svg`, read once, parsed once) and the avatar drawing in `figure.ts` (disc, double ring, face, `data-face`, `data-role`, fallback to the default face); verify the draw scenarios pass.
- [x] 4.3 Draw the label under the disc in `scene.ts` and `overlay.ts` through one area function for `placement` Inside and Below (and only when `text` exists); Vitest first for that function (box, width, gap, centering); verify with `npm run test:unit`.
- [x] 4.4 Add `TextLayout.extent` and the gateway step that measures the shapes of `Delta.measure` and sends `textExtent` in the same task (also after a seed and an open), with the width cut at the text area (Playwright first: the e2e hook reads the extent the page sent, for a short and a long name); keep the selection outline on the disc whatever the name (the core hit test of 3.5 does the clicking; the scene draws the outline of the disc only); verify "A named avatar is hit on its name", "The outline stays the disc", "An avatar with no name is hit on its disc only" and "A drag from the name moves the avatar".
- [x] 4.5 Playwright tests first for "The avatar tile shows the default smiley" and the palette (24 tiles, order, "The avatar tile arms the avatar tool"); add the family to `Palette.tsx`, the tile through `figure.ts`, and `palette.family.person` and `kind.avatar` in both dictionaries; update the existing count tests (23 to 24, the order of families) in `icon-toolbar.spec.ts` and `shape-definitions.spec.ts`; verify those specs pass.
- [x] 4.6 Update `unfix-shapes.spec.ts` for the layer scenarios (post-it after avatar, avatar after Crews, Crew created later stays behind); verify they pass.

## 5. The name under the avatar

- [x] 5.1 Playwright tests first for every scenario of "An avatar has an optional name under its disc" (Name button, double click on the avatar and on the name, Enter, never named draws nothing, opening and leaving adds nothing, written name, Enter ends, pasted line break, Escape, click outside, emptying, an emptied name is no longer clickable, format characters, no formatting toolbar, long name, moves with the avatar, drag from the name, same name adds no step); verify they fail.
- [x] 5.2 Vitest first for the plain mode: the extensions of a `plain` kind hold no mark and no block, a pasted line feed becomes a space, and a name with `*a* # [b](c)` goes through the codec and back unchanged; then add the plain editor in `overlay.ts` (Document, Paragraph, Text; Enter commits) and do not mount `TextToolbar` for a plain kind; verify `npm run test:unit`.
- [x] 5.3 Open the field from the Name button (via the gateway and `EditSelection`), from a double click on the disc or on the name, and from Enter; verify the scenarios of 5.1 pass in Chromium and WebKit.

## 6. The avatar toolbar and the grid

- [x] 6.1 Playwright tests first for "Selecting one avatar shows its toolbar" (all nine scenarios); verify they fail.
- [x] 6.2 Add `selectedAvatar` to the gateway state (single avatar, no drag, no open text, box in screen pixels) and the `AvatarToolbar` component with Face, Role, Name and Delete as icon buttons (new Lucide glyphs in `assets/pictos/`, recorded in `assets/pictos/README.md`); verify 6.1 passes and `src/app/icons/icons.test.ts` still passes.
- [x] 6.3 Playwright tests first for "The face is chosen in a grid of every smiley" (all nine scenarios); verify they fail.
- [x] 6.4 Add the grid (125 buttons, current face pressed, Face button shows the current face, scroll, keyboard, Escape closes the grid only, a press outside closes it) and `SetAvatarFace` in the gateway; verify 6.3 passes in both browsers.
- [x] 6.5 Playwright tests first for "The role is Member or Lead" (three scenarios), then the Role button with `aria-pressed` and `SetAvatarLead`; verify they pass.
- [x] 6.6 Playwright tests first for "An avatar can be deleted from its toolbar" (three scenarios), then the Delete button with `DeleteSelection`; verify they pass.

## 7. Undo and redo

- [x] 7.1 Playwright tests first for every scenario of "Avatar gestures are undo steps" (creation, face, role, name written, emptied, deleted, one gesture one step, grid and toolbar are not steps), with the Cmd/Ctrl+Z and redo shortcuts; verify they fail.
- [x] 7.2 Fix whatever the tests show (nothing expected: the gestures reuse the existing operations); verify `e2e/avatars.spec.ts` and `e2e/undo-redo.spec.ts` pass in Chromium and WebKit.

## 8. Translation, file and licenses

- [x] 8.1 Vitest first (`src/i18n/i18n.test.ts`): every dictionary key of the avatar controls exists in both languages; every file of `assets/avatars/smyley/flat/` has a name in both languages in `src/i18n/faces.ts`, none is empty, none repeats within a language; then add the keys and the table (English from `index.json`, French written and listed for the owner's review); verify `npm run test:unit`.
- [x] 8.2 Playwright tests first for "The avatar controls and the face names are translated" (five scenarios); wire the grid and the toolbar to the language and verify they pass; verify switching language with the grid open keeps it open.
- [x] 8.3 Playwright tests first for "The face and the role of an avatar travel in the file" (six scenarios, with `e2e/helpers/files.ts`: save, read `document.json` and the archive listing, open); verify they fail, then fix the codec glue if any (the field is in `Document`, nothing is expected); verify they pass and a saved document with no avatar is byte for byte as before.
- [x] 8.4 Ship the Fluent Emoji notice with the build (`THIRD_PARTY_NOTICES` holding the text of `assets/avatars/smyley/LICENSE-fluentui-emoji.txt`) and add the "bundled in the application" status to `assets/README.md`; verify the file is in `dist/` after `npm run build`.

## 9. Parity fixture and measures

- [x] 9.1 Record the session `avatars` (create, face, role, name with its `textExtent`, edit, move, click on the name, delete, undo, redo) with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "avatars"` after writing its test `Replay reproduces a session with avatars`; verify it replays natively (`cargo test`), in Chromium and in WebKit, and that the five older fixtures are not modified (`git status` on `crates/board-core/tests/fixtures/`).
- [x] 9.2 Measure the page bundle before and after (`npm run build`) and the open time of the grid with 125 faces in Chromium; write both numbers in the decision (design D3); if the bundle grows by more than 0.5 MB, ask the owner before keeping the eager loading.

## 10. Wrap up

- [x] 10.1 Write `docs/decisions/0015-avatars.md` (kind and data, inputs, the name as plain text under the disc, the values chosen by the editor: size 40, ring, 70 % face, name field 96 wide and the font 12, the name extent sent by the page (D10), the French names), add it to `docs/decisions/README.md`, update `docs/prd.md` (item of the order of work) and `docs/open-questions.md` (the people avatars question: what is answered, what stays: photos, colors, lead marker around a photo); verify the links with a search.
- [x] 10.2 Run the whole suite and verify everything is green: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npm run test:e2e` (both projects); run `openspec validate avatar-smileys --strict`.
- [x] 10.3 Look at the result in the real app (`npm run dev`, `?e2e=1` not needed): a diagram with a Base, three Crews and about six avatars including a Lead with names, and compare with `unfix/images/kit/kit-avatars-p1.png` and the examples in `unfix/images/kit/`; note any visual difference to the owner.
- [ ] 10.4 Commit with Conventional Commits on the branch, open the pull request, wait for CI green, then merge (never push to `main`); tell the user.
