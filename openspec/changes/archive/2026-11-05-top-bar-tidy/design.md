# Design

## Context

The top bar is two toolbars built from two ordered lists (`FILE_COMMANDS`, `DISPLAY_COMMANDS` in
`src/app/topBar.ts`) and rendered by `src/app/Toolbar.tsx` with `IconButton` (role `switch` and
`aria-checked` for a switch, the tooltip hook of `Tooltip.tsx`). The Display group today holds seven
switches and Help; the state and setters of the switches are props of `Toolbar`, so folding them
behind a button changes the rendering, not the data flow. The page measures the whole bar to place
the palette under it (`--top-bar-bottom`). The magnet pictogram exists (`ui-snap-on`, Lucide); no
wrench exists. See proposal.md for the motivation and the specs for the behavior.

Everything here is page code: the change touches no shell function, so nothing goes through the
`HostAdapter` or the preload. The Help dialog is opened by the same page callback as before.

## Goals / Non-Goals

**Goals:**
- Help last in the File group; one settings button in the Display group; the seven switches
  unchanged inside a panel; the three ways to unfold and four ways to fold of the brief, usable
  with a keyboard or a touch screen alone.
- A bar that stays whole at every width, with thresholds re-measured.
- Existing tests keep their intent; only their way of reaching a switch changes.

**Non-Goals:**
- No change to what a setting does, to the document, to the file format or to the Help dialog.
- No new keyboard shortcut. No menu entry for the settings.
- No animation work: only the "no animation under reduced motion" rule.

## Decisions

**D1. The data: one list per group, the switches in a third list.** `FILE_COMMANDS` gains
`help-button` at its end (7 entries). `DISPLAY_COMMANDS` is replaced by `BEHAVIOR_SWITCHES` (the
seven switches, same entries, same order, same ids) and one `BEHAVIOR_BUTTON` entry (id
`behavior-button`, label `toolbar.behavior`, icon `ui-behavior-settings`). The Display group maps
over a one-element list, so a later command could still join it. *Alternative*: keep one
`DISPLAY_COMMANDS` list with a `panel` flag; rejected, two lists say what the spec says.

**D2. The Help button changes group, not identity.** Same id (`help-button`), same label key, same
ref (`helpButtonRef`), same callback; it moves into `FILE_COMMANDS`, so the File group renders it
like any other file command. Only the `fileActions` map gains `'help-button': onHelp`. The focus
return of the dialog is unchanged.

**D3. The panel is always in the DOM and hidden when folded.** The panel element exists next to
the button with `hidden` when folded. Reasons: `aria-controls` must name an existing element; the
state of the switches stays readable by tests with `toHaveAttribute` while folded (a hidden element
is out of the Tab path and the accessibility tree, so the spec's "not in the Tab path while folded"
still holds); no mount/unmount of the buttons and of their tooltips. A press on a hidden switch is
impossible, so the tests unfold first. *Alternative*: render the panel only while unfolded; rejected
because it breaks `aria-controls` when folded and makes every state assertion fail while folded.

**D4. One `open` state, set by five sources.** `open` is React state of a small component
(`BehaviorMenu`) beside the group. Sources: `pointerenter` of the wrapper (button and panel share one
wrapper, so the gap between them is part of it) with `pointerType !== 'touch'`; `click` on the
button (sets true, never toggles); `focus` of the button; and the folds: a 300 ms timer started by
`pointerleave` of the wrapper and cleared by a new `pointerenter`; `keydown` Escape inside the
wrapper; `focusout` whose `relatedTarget` is outside the wrapper; `pointerdown` on the document
outside the wrapper. **Click never folds** (spec): with a mouse, the pointer enters first and hover
has already unfolded, so a toggling click would fold what the user just opened; Playwright's
`click()` does the same move-then-press. A user closes the panel by moving away, with Escape, or by
moving the focus. *Alternative*: toggle on click and pin the panel; rejected as more state (hover
and pinned) for no request in the brief.

**D5. Folding with Escape or by the pointer returns the focus to the button, without unfolding.**
If the focus was inside the panel when it folds, the panel (now hidden) would drop the focus to the
body. The component moves the focus to the button and raises a one-shot `ignoreNextFocus` flag so
that the button's own `focus` handler does not unfold the panel again (D4 unfolds on focus). The flag
is cleared by the handler or by a 0 ms timer so a later real focus still unfolds. A fold caused by
`focusout` or by an outside press does not move the focus (the user chose another place).

**D6. Layout: the panel is a popover, the bar does not change.** The wrapper is `position:
relative`; the panel is `position: absolute; top: 100%; right: 0` with a small `padding-top` instead
of a margin, so no gap breaks the wrapper's hover area. It has the look of a bar (white, thin
border, 6 px radius, a row of the seven switch buttons, 4 px gap) and a `z-index` above the palette.
It takes no space in the flow, so the bar and the palette never move (scenario "The panel moves
nothing"). In a narrow window the panel is wider than the settings button but narrower than the
window down to the smallest width under test; it is aligned to the right edge of the wrapper and
`max-width: calc(100vw - 24px)` with wrapping inside, so it never leaves the page (scenario "The
unfolded panel stays whole in a narrow window").

**D7. Narrow thresholds are measured at apply, not guessed.** Computed from the first measurements
(File group of six buttons = 226 px, so about 36 px per button; Display group of one button about
46 px): one row needs about 12 + 262 + 8 + 46 + 12 = 340 px. The apply step measured it (a throwaway
Playwright loop that narrows the window one pixel at a time until the Display group drops under the
File group, as decision 0057 did for 605 px): the File group is 262 px wide, the Display group 46 px,
and the bar stays on one row down to **340 px** exactly. The estimate is confirmed, so the one-row
scenario is pinned at **360** (20 px of margin) and the wrap scenario at **320** (20 px under the
limit); both numbers are in the spec and in the tests. The unfolded panel is 262 px wide (seven
32 px switches, six 4 px gaps, 6 px padding and a 1 px frame on each side), drawn 7 px below the
button and lined up with the Display bar; it fits in a 320 px window (`BehaviorMenu` shifts it to
12 px from the left when the wrapped bar puts the button at the left).

**D8. The pictogram is composed, not invented.** `ui-behavior-settings.svg` combines the Lucide
`magnet` already in `ui-snap-on.svg` and the Lucide `wrench` at reduced size in one 24 x 24 box
(magnet at the top left, wrench at the bottom right), stroke `currentColor` like the others. It is
a modified work of two ISC icons, recorded like `ui-snap-off` ("TimeToUnfix, after Lucide", MIT)
with both upstream names in the README row; a Lucide `wrench` is added to the credits table of the
Help dialog only if that table lists icons one by one (the apply step checks `assets/README.md`
and the credits source).

**D9. The seven switches have no keyboard shortcut today.** The brief says every switch "keeps its
shortcut"; the code and the Help dialog list none (the switches are buttons only). Nothing is
lost, and none is added (non-goal). The spec says so explicitly.

**D10. Test access: one helper unfolds first.** `e2e/helpers/behavior.ts` exports
`openBehaviorPanel(page)` (focuses the settings button, waits for `aria-expanded="true"`) and
`behaviorSwitch(page, testId)` (opens, returns the locator). The 85 call sites that press a switch
use `behaviorSwitch`; the sites that only read `aria-checked` may keep `getByTestId` because the
panel is in the DOM (D3). The helper is first written **tolerant** (if there is no
`behavior-button`, it does nothing) so the test-only refactor is green on the old UI and goes in its
own commit; it is made strict (fails without the button) in the last task, once the UI exists.
Focus (not hover) opens the panel in the helper, because it does not depend on where the pointer
is, and the pointer leaving later cannot fold it under the test: focus stays on the button or inside
the panel while the test works (a pointer leave still folds it, so a test that presses a switch and
then moves the mouse away re-opens through the helper on its next use).

**D11. Scenario names kept even when their body moved.** `openspec validate` refuses a MODIFIED
requirement that drops a scenario, and tests reuse scenario names. Two old names are therefore kept
on purpose with the text corrected: "The Export button comes just after Import image" (icon-toolbar)
and "The Export button is the last of the File group and opens the dialog" (export). Their bodies now
say Export is immediately left of Help. The top bar requirement, whose scenarios mostly change, is
REMOVED and re-ADDED under a new name instead.

## Risks / Trade-offs

- [Focus-opens-panel plus Tab path: the first Tab into the button puts the seven switches in the
  Tab path, so a user going past the button now crosses seven stops] → accepted by the brief
  ("keyboard focus unfolds"); Escape folds, and the panel follows the button in the path so Shift+Tab
  and Tab behave in reading order.
- [A pointer-only fold race: the 300 ms timer fires while the user is entering the panel] →
  `pointerenter` of the wrapper clears the timer; the wrapper contains the gap (D6); a scenario pins
  the travel from the button to a switch.
- [Touch: no `pointerleave`, no hover] → click or tap unfolds, an outside press or a focus move
  folds (D4); `pointerenter` is ignored for `pointerType: 'touch'` so a tap's synthetic hover does
  not race the click.
- [Re-focus after Escape reopens the panel] → D5's one-shot flag, pinned by "Escape folds the
  panel".
- [Many tests touched at once] → the helper refactor is its own green commit before any new
  behavior; the strict helper comes last, and a failing test then points at a site that still
  presses a hidden switch.
- [The Help button, once in the File group, widens it by about 36 px: the narrow wrap changes] →
  D7 re-measures; both groups together are narrower than before.

## Migration Plan

No data migration: the document and the file format do not change. Rollback is a revert of the
commits of the change. The decision record `docs/decisions/0060-top-bar-tidy.md` (next free number)
and its row in `docs/decisions/README.md` are written in the apply step.
