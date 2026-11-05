# Proposal

## Why

The top bar has grown crowded. Help, which is about the application and not about the document's
display, sits at the end of the Display group, and the Display group itself is a row of seven
switches that the user touches rarely (the Base rules, the shadows, the grid, the magnet, the
guides). The owner (issue #129) wants the bar tidied: Help goes back to the file side, and the
little-used behavior switches fold behind one button.

## What Changes

- **Help** leaves the Display group and becomes the last button of the File group, right after
  Export. Its dialog, its `?` key, its menu entry and its focus return are unchanged.
- The **Display group** becomes **one settings button** showing a magnet and a wrench together
  (named "Behavior settings" / "Réglages du comportement"). It unfolds a **panel** that holds the
  seven switches unchanged (the four rule switches, the grid, the snap, the guides).
- The panel unfolds on pointer hover, on click or tap and on keyboard focus. It folds when the
  pointer has left the button and the panel for about 300 ms, on Escape, when the focus leaves both,
  and on a press outside. `aria-expanded` and `aria-controls` on the button; no gesture needs a
  pointer; no animation under `prefers-reduced-motion`.
- A new pictogram (magnet and wrench, from Lucide, ISC) joins `assets/pictos/` with its license row.
- The narrow-window thresholds of the bar are re-measured with the new content (the bar is now much
  narrower: seven buttons and one button instead of six and eight).
- No behavior of any setting changes. No new undo step: unfolding and pressing a switch were and
  stay outside the history.
- The e2e tests that press a switch unfold the panel first, through one shared helper.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `icon-toolbar`: the File group gains Help at its far right; the Display group becomes one
  settings button with a panel (new requirement for the unfold and fold behavior); the top bar
  requirement is replaced under a name that no longer says "of switches"; the icon, name and
  language requirements list the new button; the grid and magnet requirement and the switches
  requirement point to the panel; the narrow-window scenarios take re-measured widths.
- `help-dialog`: the Help button is in the File group (opening and focus return).
- `i18n`: the Help button scenario names the File group; a new requirement names the settings
  button and its panel in both languages.
- `export`: Export is no longer the last button of the File group (Help follows it).
- `grid-snap`, `alignment-guides`, `base-non-overlap`, `shape-resize`, `shape-shadows`: the
  requirement that says where the switch lives now says the settings panel of the Display group.
- `laser-pointer`: a press on a control that leaves the mode also covers the settings panel and the
  Help button of the File group.

## Impact

- Code: `src/app/topBar.ts` (the two command lists), `src/app/Toolbar.tsx` (the group, the button,
  the panel, the unfold logic), `src/app/ui.css`, `src/app/icons/keys.ts`, `src/i18n/` (fr, en),
  `assets/pictos/` (one SVG, one README row), `src/app/BoardPage.tsx` only if the Help focus return
  needs a change (it should not).
- Tests: `e2e/icon-toolbar.spec.ts` and the ~85 call sites of the seven switch test ids in 16 e2e
  specs (a helper unfolds first), `src/app/topBar.test.ts`, `src/app/icons/icons.test.ts`.
- No change to the Rust core, the document, the file format, the shell or the HostAdapter.
- Touchy: the top bar and its keyboard path. The gate runs with `--desktop`.
