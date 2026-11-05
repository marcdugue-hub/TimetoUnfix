# 0060 — Help in the File group, the seven switches behind one settings button

- **Date**: 2026-11-05
- **Status**: Accepted (owner's brief of issue #129)
- **Change**: `top-bar-tidy` (issue #129)
- **Builds on** 0049 and 0057 (the width of the top bar, measured), 0059 (the language control
  left the bar)

## Context

The top bar had grown crowded. Help, which is about the application and not about the display of the
document, sat at the end of the Display group, and the Display group was a row of seven switches
that the user touches rarely. The owner wants Help back on the file side and the switches folded
behind one button. Only the page changes: no shell function, no document field, no setting.

## Decisions

1. **Three lists, not two (D1).** `FILE_COMMANDS` gains `help-button` at its end (seven commands);
   `BEHAVIOR_SWITCHES` holds the seven switches (same ids, order, labels, pictograms);
   `BEHAVIOR_BUTTON` is the one command of the Display group (`behavior-button`,
   `toolbar.behavior`, `ui-behavior-settings`). *Rejected*: one `DISPLAY_COMMANDS` list with a
   `panel` flag.
2. **Help changes group, not identity (D2).** Same id, label, ref and callback; the File group
   renders it from its list. Its dialog, the `?` key and the focus return are unchanged.
3. **The panel is always in the DOM, hidden while folded (D3).** A `<fieldset hidden>` next to the
   button, so that `aria-controls` names an element that exists and a test can read `aria-checked`
   while folded; a hidden element is out of the Tab path and the accessibility tree.
   *Rejected*: mounting the panel only while unfolded.
4. **One `open` state, five sources (D4).** Unfold: pointer enter on the wrapper of the button and
   the panel (touch ignored, a tap unfolds through the click), a click on the button (it only
   unfolds, never folds: with a mouse the hover has already unfolded), focus of the button. Fold: a
   300 ms timer started by the pointer leaving the wrapper and cleared by a new enter, Escape (the
   key reaches nothing else), a `focusout` whose target is outside the wrapper, a capture
   `pointerdown` outside. *Rejected*: toggling on click with a pinned state.
5. **A fold by Escape or by the pointer returns the focus to the button without unfolding (D5)**,
   through a one-shot flag that the focus handler consumes; a fold by blur or by an outside press
   leaves the focus where the user put it.
6. **Layout (D6).** The panel is a popover (`position: absolute`, `top: 100%`, a 7 px transparent
   top padding so that no gap leaves the wrapper, `right: -7px` so that its bar lines up with the
   Display bar, `width: max-content`, `max-width: calc(100vw - 24px)`). A layout effect shifts it
   back to 12 px from the page edge when the wrapped bar puts the button at the left. It takes no
   room in the flow: the bar and the palette never move. A 120 ms opacity transition with an
   `@starting-style` entry, removed under `prefers-reduced-motion: reduce`.
7. **Widths measured at apply (D7).** The File group is 262 px wide (seven buttons), the Display
   group 46 px, and the bar stays on one row down to **340 px** (12 + 262 + 8 + 46 + 12), found by
   narrowing the window one pixel at a time. The one-row scenario is pinned at 360 px and the wrap
   scenario at 320 px (they were 620 and 500). The unfolded panel is 262 px wide.
8. **The pictogram is composed (D8).** `ui-behavior-settings.svg`: the Lucide `magnet` and `wrench`
   (ISC) scaled to 0.58 in one 24 x 24 box with a wider stroke, recorded like `ui-snap-off`
   ("TimeToUnfix, after Lucide 1.55.0", MIT for the combination). The credits of the Help dialog
   list collections, not icons: nothing to add there.
9. **No keyboard shortcut was lost (D9).** The seven switches had none; none is added. A switch is
   reached with Tab from the settings button, Space or Enter presses it.
10. **Tests (D10).** `e2e/helpers/behavior.ts`: `openBehaviorPanel` (focuses the button, waits for
    `aria-expanded`), `behaviorSwitch`, `pressBehaviorSwitch`; the 85 sites that press a switch use
    them. First tolerant (no-op without the button, so the refactor was green on the old bar), then
    strict. Hover is tested by itself; the helpers use the focus, which does not depend on where the
    pointer is.
11. **Scenario names kept (D11).** "The Export button comes just after Import image" and "The
    Export button is the last of the File group and opens the dialog" keep their historic names
    with corrected bodies; the old top bar requirement is removed and added again under "The top bar
    holds a File group and a Display group".

## Undo and redo

Unfolding, folding and pressing a switch add no undo step (a setting is outside the history,
`document-file`, 0041). No new gesture is added; "Unfolding and a switch are no undo step" pins it
(create a shape, turn a switch off, fold, undo: the shape goes and the switch stays off; redo brings
the shape back).

## Consequences

- The Tab path crosses the seven switches after the settings button while the panel is unfolded
  (keyboard focus unfolds it); Escape folds it.
- In the web build the language is changed in the Properties dialog, which takes the focus and so
  folds the panel: the scenario "The panel is named in both languages" unfolds it again.
- Pre-existing: three `avatars.spec.ts` scenarios ("follow the language") fail on the base commit
  too (the face palette closes when the Properties dialog applies the language); not part of this
  change.
