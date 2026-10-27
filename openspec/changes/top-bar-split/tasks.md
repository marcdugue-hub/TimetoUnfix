# Tasks

## 1. The two command lists, without a browser

- [ ] 1.1 Write `src/app/topBar.test.ts` first (Vitest, it fails): `FILE_COMMANDS` holds `new-button`,
      `open-button`, `save-button` in that order; `DISPLAY_COMMANDS` holds `language-button`,
      `non-overlap-switch`, `member-resize-switch`, `scale-members-switch`, `shadows-switch`,
      `grid-toggle`, `snap-toggle`, `guides-toggle` in that order; every entry carries a key of the
      dictionaries; run `npm run test:unit` and watch it fail
- [ ] 1.2 Implement `src/app/topBar.ts` (`FILE_COMMANDS`, `DISPLAY_COMMANDS`) and make
      `npm run test:unit` pass; check that `src/layering.test.ts` still passes (no value imported
      from `src/core-pkg`)

## 2. The top bar, a File group and a Display group (`icon-toolbar`)

- [ ] 2.1 Write the failing Playwright tests of "The top bar holds a File group and a Display group" in
      `e2e/icon-toolbar.spec.ts`, named exactly: "The File group holds New, Open and Save in order",
      "The Display group holds the language control and the seven switches in order", "The two groups
      sit in the top corners", "Both groups stay visible in a narrow window", "The Display group wraps
      under the File group", "The keyboard path crosses both groups", "The two groups are named in the
      language"; run `npx playwright test e2e/icon-toolbar.spec.ts --project=chromium` and watch them
      fail
- [ ] 2.2 Rebuild `src/app/Toolbar.tsx` as the container of the two groups (design D1, D4): the File
      group from `FILE_COMMANDS`, the Display group from `DISPLAY_COMMANDS` with the language control
      first, a separator between the language control and the seven switches, the alert under the
      File group, every button keeping its `data-testid`, its name, its pictogram and its tooltip;
      render the bar first in `src/app/BoardPage.tsx`
- [ ] 2.3 Add the group names to `src/i18n/en.ts` and `fr.ts` (`toolbar.fileGroup` "File"/"Fichier",
      `toolbar.displayGroup` "Display"/"Affichage"), drop `toolbar.commands`, and make the scenarios
      of 2.1 pass
- [ ] 2.4 Make the bar wrap and the palette follow it (design D1, D2): the flex row and its wrap in
      `src/app/ui.css`, the measured `--top-bar-bottom` written by `BoardPage`, `.palette` reading it;
      verify "Both groups stay visible in a narrow window", "The Display group wraps under the File
      group", "The palette sits on the left, below the toolbar" and "The palette scrolls in a short
      window"

## 3. The palette without the laser pointer (`icon-toolbar`)

- [ ] 3.1 Write the failing Playwright test "The palette holds no laser pointer tile" in
      `e2e/icon-toolbar.spec.ts`, and update the two palette scenarios of the spec with the same
      intention ("The palette lists every kind in groups", "The palette shows the five groups in
      order": no laser group, 25 buttons): watch them fail
- [ ] 3.2 Remove the laser group from `src/app/Palette.tsx` and the `laser` / `onLaser` props, drop
      `palette.family.laser` from both dictionaries, and add the unit assertion of
      `src/i18n/i18n.test.ts` that the key is gone (design D7); make the scenarios pass
- [ ] 3.3 Run `npx playwright test e2e/icon-toolbar.spec.ts --project=chromium` and check that every
      scenario of the file passes, the laser group's own removed with its scenarios

## 4. The laser toggle in the zoom cluster (`zoom-controls`)

- [ ] 4.1 Write the failing Playwright tests of "The cluster holds the laser toggle" in
      `e2e/zoom-controls.spec.ts`, named exactly: "The laser toggle sits at the end of the cluster",
      "The laser toggle is named in both languages", "The laser toggle shows its pressed state",
      "The laser toggle arms no tool", "The laser toggle works from the keyboard"; watch them fail
- [ ] 4.2 Turn the cluster into a container (design D5): the group named "Zoom" with minus, number
      and plus, the separator, then the laser button with `testId="laser-tile"`, `pressed`, its
      `data-laser-tile` attribute and the `ui-laser` pictogram; pass `laser` / `onLaser` from
      `BoardPage` to `ZoomControls` instead of `Palette`
- [ ] 4.3 Grow the footprint of the cluster in `src/app/zoom.ts` (`CLUSTER_WIDTH`) and the hint's
      `max-width` in `src/app/ui.css`; verify "The controls sit in the corner of the board area",
      "The text toolbar stays clear of the controls", "The avatar toolbar stays clear of the controls"
      and "The hint keeps clear of the zoom controls" of `e2e/laser-pointer.spec.ts`
- [ ] 4.4 Read the cluster's accessible name on the zoom group inside the container in "The controls
      are named in the language" and in "Only the number shows a word", with the same intention, and
      run `npx playwright test e2e/zoom-controls.spec.ts --project=chromium`

## 5. The laser pointer from its new place (`laser-pointer`)

- [ ] 5.1 Update `e2e/laser-pointer.spec.ts` with the same intention: the toggle is found by
      `laser-tile` in the cluster; "The laser tile turns the mode on and off", "Entering the mode
      closes an open text" and "A press on the laser tile only leaves the mode" press it there; run
      the file and watch the three fail before the wiring of 4.2 is in place
- [ ] 5.2 Check the mode's own rules from the new place: "The mode leaves the document and the history
      untouched", "The board is inert while the mode is on" (every scenario), "Escape leaves the mode"
      and "A press on the top toolbar leaves the mode and acts"; report any scenario that cannot pass
      without a change to the mode rather than weakening it
- [ ] 5.3 Task of its own for undo/redo: verify that pressing the toggle from the cluster adds no undo
      step and leaves the document untouched, with "The mode leaves the document and the history
      untouched", "The laser tile turns the mode on and off" and "A press on the laser tile only
      leaves the mode", and with the undo tests of `e2e/undo-redo.spec.ts` that press a switch of the
      top bar

## 6. The tests this change edits, the checks and the record

- [ ] 6.1 Update the remaining tests this change edits with the same intention (design D8):
      `e2e/icon-toolbar.spec.ts` (the bar's button count now read across the two groups, 25 palette
      buttons), `e2e/i18n.spec.ts` ("The palette groups are named in both languages" without
      "Presentation"), `e2e/helpers/*` if a helper reads the bar, and run each changed file on its own
- [ ] 6.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and
      `npm run test:unit`, then the full `npm run test:e2e`, and fix what fails without weakening,
      skipping or deleting a test
- [ ] 6.3 Run the desktop smoke where the change can reach it: `npm run build`, `npm run
      build:electron`, then `npm run test:desktop` (under `xvfb-run -a` on Linux), and check that
      "Desktop: The buttons use the native dialogs" still finds Save by its test id
- [ ] 6.4 Write the decision record `docs/decisions/0038-top-bar-split.md` (the wrapping bar and its
      two command lists, the palette following the bar's height, the container of the zoom cluster
      and its wider footprint, no shell minimum, the key that goes) and add its row to
      `docs/decisions/README.md`
- [ ] 6.5 Commit on `change/top-bar-split` with Conventional Commits, the message naming the tests
      that changed and why (the bar read as two groups, the laser tile moved to the cluster, the
      "Presentation" group and its key removed)
