# Design

## Context

The ten tests fail on the Ubuntu runner for four reasons, each reproduced locally in Playwright's Linux image (`mcr.microsoft.com/playwright:v1.64.0-noble`) with `fonts-dejavu-core` installed, so that `system-ui` resolves to DejaVu Sans as on the runner (in the bare image it resolves to WenQuanYi Zen Hei and the font failures do not show):

1. **The page tab under the start of a drag.** The tab "Page 1" is a button of the page laid over the board; its width follows its text. At the default camera, document point (90, 90) is client point (218, 90). The tab ends at x = 217.8 with the Mac's font and at x = 221.9 with DejaVu Sans, so on Linux the press lands on the tab and no rectangle is drawn. Tests: `board-interaction.spec.ts` "Selecting with a rectangle moves nothing", the `selectAllThree` helper of `clipboard.spec.ts` (three tests), `shape-lifecycle.spec.ts` "A connector deleted with both its elements is deleted once" (through its own drag), `connectors.spec.ts` "A connector moved with its two elements keeps them".
2. **The application's menu off macOS.** `gateway.ts` opens the application's context menu on a Control + right press everywhere except on macOS (`IS_MAC && e.ctrlKey`: there Control is the lasso key). In "A Control press does not open the browser menu", the second press opens that menu off macOS, and the third press, outside it, is swallowed by `ContextMenu.tsx` (`preventDefault` and `stopPropagation` at the capture phase on `document`): the browser menu is still prevented, as the test wants, but the test's bubbling listener on `window` never sees the event.
3. **Chromium's double-tap delay.** Measured on Linux: a tap 0 ms after the end of a swipe makes `pointerdown`, `pointerup`, `touchstart`, `touchend` and no `click`; 400 ms after, it makes the `click`. The touch toolbar's Undo and Redo act on `click`. Tests: `touch.spec.ts` "Undo and Redo take back and replay the drag of a finger" and "Undo on a tablet takes back only its own gesture".
4. **`isDocumentEdited` off macOS.** On Linux Electron's `BrowserWindow.isDocumentEdited` exists and always returns false (the edited state is a macOS feature). The helper `editedStateOf` returns `null` only when the function is missing, so the test, which skips the check on `null`, polls for `true` forever.

No module of the page or the shell changes, so nothing goes through the `HostAdapter`.

## Goals / Non-Goals

**Goals:**
- Each of the ten tests checks what it checked before, and passes with the Mac's font and with DejaVu Sans.
- A local command reproduces the runner's Chromium, so that a failure seen in CI can be replayed on the Mac (this change and the next one, on the measure of text, need it for their Red lines).

**Non-Goals:**
- The eleven failures caused by the measure of text (separate change).
- Loosening a tolerance, skipping a test or marking one as flaky.
- Running the tests that join a server in the Linux container (the CI does that).

## Decisions

- **D1. Start the rectangle from the opposite corner.** The rectangle selection of the core (`crates/board-core/src/brush.rs`) has no direction: a rectangle from (570, 410) to (90, 90) selects what one from (90, 90) to (570, 410) selects. The start is then a point of the empty board far from any control, and the end may pass over the tab: the board holds the pointer capture during a drag. Alternatives: move the camera (changes the scene the test describes), or start at (90, 110) (still close to the tab, and inside the Base of some fixtures).
- **D2. Count the context menu events at the capture phase.** The test records each `contextmenu` event on `window` at the capture phase, the first listener of the dispatch, and reads `defaultPrevented` after the presses, when each dispatch has ended. It then sees all three presses on every system and still fails if one press lets the browser menu open. Alternative: press Escape between presses to close the application's menu (hides the case where the menu itself is what prevents the browser's).
- **D3. The swipe helper waits for the double-tap delay.** `swipe` in `e2e/helpers/touch.ts` waits 350 ms after lifting the finger (only when it lifts it), a little more than Chromium's 300 ms, with a comment that says why. A real finger never taps Undo within that delay; the application keeps acting on `click`. Alternatives: a wait in the two tests only (the next touch test would fall into it again), or Undo on `pointerup` (a product change for a synthetic timing).
- **D4. `editedStateOf` answers by platform.** It returns `null` when the main process does not run on macOS (`process.platform !== 'darwin'`, read in the main process), as its comment and the test already state.
- **D6. `focusWindow` waits for the focus it asks.** Found by the second CI run: on Linux (X11 under `xvfb-run`) the focus that `focusWindow` asks arrives after the call returns, so `chooseMenuItem`, which acts on `BrowserWindow.getFocusedWindow()` first, sent "Français" of the View menu to the first window instead of the opened document ("Choosing a language in the menu is not an undo step": `language` stayed undefined). `focusWindow` now polls, for at most 2 seconds, until the focused window is the one asked or no window is focused (a locked macOS session never reports one, which the helper already allows for). Alternative: make `chooseMenuItem` prefer the window last focused by the test (wrong when a test moves the focus by other means, such as opening a window).
- **D7. Escape waits for the focus that comes back to the page list.** Found by the second CI run (shard 2, "The background dialog follows the language", passing 20 times out of 20 locally on Linux and on the Mac): after a dialog of a page closes, the focus comes back to the page list (spec `pages`: "the focus SHALL be on the row of the page whose background the dialog set") through an effect of the page; under the runner's load the test pressed Escape before, the press reached no element of the list, and the list stayed open. A helper `escapePageListAfterDialog` waits for the focus in the list, then presses Escape and expects the list closed; the four tests that press Escape right after a dialog of a page closes use it. Alternative: a fixed wait (hides the specified focus instead of checking it).
- **D5. A local Linux run, `npm run test:e2e:linux`.** The script `scripts/e2e-linux.sh` builds the image of `scripts/e2e-linux/Dockerfile` (Playwright's image at the version of `package-lock.json`, plus `fonts-dejavu-core`) and runs `npx playwright test --project=chromium` on the arguments in it, against a dev server the script starts on the Mac with `--host 0.0.0.0` (port `TTUFX_PORT`, default 5174 so that it does not collide with a running `npm run dev`). A small proxy in the container forwards the page's port to the host. The servers of the online tests are not started: those tests are not run this way. Alternative: GitHub only (one round trip of 20 minutes per attempt).

## Risks / Trade-offs

- [The runner's image changes its fonts] → the start points of D1 no longer depend on the tab's width, and the Linux script reproduces the current image; a new failure is seen in CI and replayed with the script.
- [350 ms per lifted swipe slows the touch tests] → a few seconds for the whole suite.
- [The container and the runner differ in something else than the font] → the ten failures were reproduced in the container before any fix; the CI run of the pull request is the final check.
