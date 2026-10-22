# Tasks

Order: failing tests first for every scenario (Rust or Vitest where no browser is needed, Playwright for what the user does), then the core, then the page. Test names are `<Requirement> › <Scenario>` exactly as in the spec. Work on the branch `change/zoom-controls` (already created; tell the user when switching).

## 1. Branch and the failing core tests

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/zoom-controls`); do not switch.
- [ ] 1.2 Add Rust tests first in `crates/board-core/src/editor_tests.rs`, under the camera section: `zoom_to_keeps_the_point_under_the_screen_point` (a document point under a screen point stays there at 1.5, 0.25 and after a clamp), `zoom_to_is_clamped_to_the_bounds` (0.001 → 0.05, 99 → 8), and `zoom_to_changes_no_document_and_adds_no_step` (the document, the selection and `can_undo` are unchanged, and undo after a `zoomTo` reverts the previous shape gesture). Run `npm run test:core` and see it fail because `Input::ZoomTo` does not exist.
- [ ] 1.3 Add Rust tests first for the camera placement used by `starter-board`: `set_camera_centers_the_given_document_point` (a 1000 × 600 viewport at 1.5 puts the given point at the centre in `to_screen`) and `set_camera_is_clamped_to_the_bounds`; run `npm run test:core` and see it fail because `Input::SetCamera` does not exist.

## 2. Failing page arithmetic tests

- [ ] 2.1 Add Vitest tests first in `src/app/zoom.test.ts` for `src/app/zoom.ts`: `wholePercent` (0.8737 → 87, 8 → 800, 0.05 → 5) and `wholePercentText` (`87 %`); `stepZoom` for 100 plus → 1.1, 58 plus → 0.7, 95 plus → 1.1 (half up), 106 minus → 1.0, 124.6 plus → 1.3 (from the actual zoom), 10 minus → 0.05 (clamp), 790 plus → 8, 800 plus → 8, 5 minus → 0.05; `atZoomMin` / `atZoomMax`; and `clearOfZoomCluster` (a bar in the corner moves above the cluster, one with no room above moves left, one far from the corner does not move). Run `npm run test:unit` and see it fail.
- [ ] 2.2 Keep the existing Vitest suites green: `src/i18n/i18n.test.ts` and `src/layering.test.ts` must pass unchanged.

## 3. Failing Playwright tests for every scenario

- [ ] 3.1 Add `e2e/zoom-controls.spec.ts` with one test per scenario, named exactly as the spec says: `The zoom controls sit at the bottom right of the board area › The controls sit in the corner of the board area`, `… › The controls do not move with the board`, `… › A press beside the controls acts on the board`, `… › The text toolbar stays clear of the controls`, `… › The avatar toolbar stays clear of the controls`; `The number shows the current zoom › The number starts at 100 %`, `… › The number follows a pinch`; `Plus and minus step by ten points › Plus adds ten points from a round level`, `… › A step rounds up to the next ten points`, `… › Half a ten-point step rounds up`, `… › Minus rounds up to the previous ten points`, `… › The step stops at 5 %`, `… › The step stops at 800 %`, `… › A step keeps the centre of the visible area`; `The number opens a menu of four levels › The menu holds the four levels`, `… › A level sets the zoom exactly`, `… › A level is applied about the centre`, `… › The number is shown when it is not a level`, `… › Escape closes the menu without a change`, `… › A press outside closes the menu without a change`, `… › The keyboard opens and closes the menu`, `… › The arrows move in the menu`; `The controls are named and translated › The controls are named in the language`, `… › A tooltip names a control`, `… › Only the number shows a word`; `Zooming is camera state and never an undo step › Undo does not change the zoom`, `… › No keyboard shortcut zooms`, `… › A zoom keeps an open text open`. Use `setCamera` only as fixture setup, real pointer and keyboard gestures for the behavior, and `readCamera` for the assertions.
- [ ] 3.2 Run `npx playwright test e2e/zoom-controls.spec.ts --project=chromium` and record that every test fails for the expected reason (no cluster, no `zoomTo`, no clearance), not because of a missing helper or a bad selector.

## 4. Core: the camera inputs

- [ ] 4.1 Add `Input::ZoomTo { level, x, y, t }` and `Input::SetCamera { center_x, center_y, zoom, width, height, t }` to `crates/board-core/src/input.rs` (camelCase serde, doc comments saying they are session state and never undo steps), and their arms in `Editor::handle`. Implement the camera math in `crates/board-core/src/editor.rs` (D1): `zoomTo` keeps the document point under the screen point and clamps the level to 5 % .. 800 %; `setCamera` puts the document point at the centre of the `width × height` viewport at the clamped zoom. Neither touches `doc`, `dirty`, `history`, `selection` or `tool`. Verify `npm run test:core` passes.
- [ ] 4.2 Run `npm run lint:rust`, then `npm run build:core` and `npm run typecheck`: the generated types expose `zoomTo` and `setCamera` inputs, and the layering tests stay green (`cargo test -p board-core --test layering`, `npm run test:unit`).

## 5. Page: the cluster, the step, the menu and the names

- [ ] 5.1 Create `src/app/zoom.ts` with `wholePercent`, `wholePercentText`, `stepZoom`, `atZoomMin`, `atZoomMax`, the cluster geometry constants (`CLUSTER_WIDTH = 130`, `CLUSTER_HEIGHT = 42`, `CLUSTER_MARGIN = 12`) and `clearOfZoomCluster`; verify `npm run test:unit` is green.
- [ ] 5.2 Add `zoomTo(level)` to `BoardGateway` (send `zoomTo` with the centre of the board area, D6), add `zoom: number` to `UiState` from `Delta.camera.zoom`, and pass it from `BoardPage` to the new component; verify `npm run typecheck` and a manual check in `npm run dev` that the number changes on Ctrl and the wheel.
- [ ] 5.3 Add the `ui-zoom-out` and `ui-zoom-in` pictograms (Lucide 1.55.0 `zoom-out` and `zoom-in`, ISC) to `assets/pictos/`, with their rows in `assets/pictos/README.md` and their keys in `UI_ICON_KEYS` (`src/app/icons/keys.ts`); verify `npm run test:unit` (the icon tests resolve every key and every row).
- [ ] 5.4 Create `src/app/ZoomControls.tsx` with the styles and the upward menu in `src/app/ui.css` (D3, D5): minus, number, plus; `aria-disabled` at the bounds; the menu of four levels, its focus and keyboard path, and Escape stopping before the board. Verify the placement, number, step and menu scenarios with `npx playwright test e2e/zoom-controls.spec.ts --project=chromium -g "zoom controls sit|number shows|Plus and minus|number opens a menu"`.
- [ ] 5.5 Add the French and English keys of D9 to `src/i18n/en.ts` and `src/i18n/fr.ts`; verify `npm run test:unit` and the three "named and translated" scenarios.
- [ ] 5.6 Make `src/app/text/TextToolbar.tsx` and `src/app/AvatarToolbar.tsx` place their bar with `clearOfZoomCluster` (D4); verify the two "stays clear of the controls" scenarios and that `npx playwright test e2e/rich-text.spec.ts e2e/avatars.spec.ts --project=chromium` stays green.
- [ ] 5.7 Run `npx playwright test e2e/zoom-controls.spec.ts e2e/board-interaction.spec.ts --project=chromium` and see every scenario green; the camera scenarios of `board-interaction` are unchanged and must still pass.

## 6. Undo and redo

- [ ] 6.1 Verify the camera adds no history entry: the scenarios "Undo does not change the zoom" and "A zoom keeps an open text open" pass, `npx playwright test e2e/undo-redo.spec.ts --project=chromium` stays green, and the Rust test of 1.2 proves it below the UI.
- [ ] 6.2 Confirm that no other gesture was added: the minus, plus and menu entries send only `zoomTo`, and none of them touches the document or the text of an open shape.

## 7. Parity fixture

- [ ] 7.1 Add a session named `zoom-controls` to `e2e/replay-fixtures.spec.ts` (minus, plus and one menu level on a small document), record it with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "zoom-controls"`, and verify with `git status` that only the new fixture file appears.
- [ ] 7.2 Verify the recorded session replays natively (`npm run test:core`) and in Chromium (`npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`); the seven existing fixtures are unchanged.

## 8. Decision record

- [ ] 8.1 Write `docs/decisions/0020-zoom-controls.md` with the camera API (`zoomTo`, `setCamera`, the fixture-only `set_camera`), the display and step arithmetic, the bounds, the cluster geometry and clearance, and the rule that zooming is never an undo step; add its row to `docs/decisions/README.md`. Verify the links and that no other decision contradicts it.

## 9. Wrap up

- [ ] 9.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and `npm run test:e2e`, and verify everything is green.
- [ ] 9.2 Run `openspec validate zoom-controls` and fix every error.
- [ ] 9.3 Commit with Conventional Commits on `change/zoom-controls` (never push, never merge) and report the commands run, the results and the files changed.
