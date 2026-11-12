# Proposal

## Why

The `presentation-sequence` change gave the document an ordered sequence of slides and a Presentation panel whose **Present** button does nothing yet. A facilitator needs to play that sequence in front of a group: full screen, one frame at a time, nothing of the editor in sight, with a way to point and to highlight. The owner decided on 2026-11-04 (issue #151) how the presentation is started, shown, navigated, animated and annotated.

## What Changes

- **Start**: the **Present** button of the panel, a keyboard shortcut, **Cmd+Enter** on macOS and **Ctrl+Enter** elsewhere (chosen here, free of conflicts, see design D2), and two new entries of the **View** menu of the desktop app, **Present** and **Present from here**. Present starts at the first slide of the sequence; Present from here starts at the selected frame, else at the frame that fills the most of the view, else at the first slide of the current page, else at the first slide. Nothing starts when the document holds no frame. Starting ends an open text and the laser pointer mode.
- **Full screen without interface**: the window goes full screen through a new `HostAdapter` method (the desktop shell sets its window full screen; the web build uses the Fullscreen API best effort and tolerates a refusal). No interface is shown: no palette, top bar, page control, panel, cards dialog, zoom controls, toolbar, handle, selection, grid, frame line or name, guide or hint. The board is read-only and the history is untouched: undo and redo do nothing.
- **Slide view**: the frame is fitted to the screen, centred, at the largest zoom at which it fits (not bound to the 5 % to 800 % of the editor); what lies outside the frame is covered with the board background `#f2f2f2`, so that it looks like a slide. The view follows a resize of the window.
- **Navigation**: Right, Down, Page Down, Space and a click go to the next slide; Left, Up, Page Up and Backspace to the previous one; Home and End to the first and the last; no wrap at the ends; **Escape** ends the presentation. A slide on another page switches the page with a cut.
- **Transition**: the document setting of `presentation-sequence`. **Animated**: the camera glides and zooms in 700 ms with an ease-in-out, the zoom interpolated in log space; a key or a click during a transition jumps to its end and starts the next one. **Cut**: immediate. `prefers-reduced-motion` forces a cut, and so does a change of page.
- **Slide number and progress bar**: "3 / 12" at the bottom right and a thin bar along the bottom edge, small and at reduced opacity, always visible.
- **Laser**: the laser pointer of `laser-pointer` is drawn during the presentation (the dot and its trail follow the pointer, a press makes a radar ring); its trigger in the editor, the toggle of the zoom cluster, is unchanged, and the presentation needs none (design D9).
- **Highlighter** (new): **H** toggles it, with a small indicator next to the number; while on, a drag draws a yellow semi-transparent stroke (`#ffe14d`, 45 % opacity, 18 screen pixels, round caps and joins, one group so that overlaps do not darken), anchored in document coordinates on its page, kept until the presentation ends; **E** erases every stroke. Strokes are never saved, never in the history, never exported.
- **Exit**: Escape, or the window leaving full screen by the system or the browser, ends the presentation and gives back the page, the camera, the selection, the armed tool, the interface as it was, the focus and the window state (it leaves full screen only when it entered it).
- **Accessible and translated**: the presentation is a region named "Presentation"; each slide is announced in a polite live region; the words are in French and English.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `presentation`: modified "The Present button starts the presentation" (it now starts it); added "The presentation starts from the panel, the keyboard and the menu", "The presentation shows the slide alone, full screen", "The keys and the click move through the slides", "The transition follows the setting of the document", "The slide number and the progress bar show the position", "Escape ends the presentation and gives the session back", "The highlighter draws over the slides until the end", "The presentation is accessible and speaks both languages".
- `laser-pointer`: modified "The laser pointer is a page mode" (starting a presentation turns the mode off); added "The laser is drawn during a presentation".
- `desktop-shell`: modified "A menu command with no key reaches the page through a typed command channel" (a third command, present); added "The View menu starts the presentation" and "The window goes full screen for a presentation".
- `help-dialog`: modified "The Shortcuts tab lists the commands in groups" (a tenth group, Presentation) and "The shortcut keys are the ones of the platform" (Space, Home, End and the present shortcut).
- `board-interaction`: added "The board is read-only during a presentation".
- `undo-redo`: added "A presentation leaves the history alone".
- `pages`: modified "Page Up and Page Down change the page" (during a presentation the keys belong to the presentation).

## Impact

- Core and model (`crates/`): no change. The presentation is page state; it switches the page with the existing `SwitchPage` input (session state) and reads the slides and the transition from the delta of `presentation-sequence`.
- Page: a new presentation controller and view in `src/app/presentation/` (start, navigation, transition, cover, number and bar, highlighter, live region), pure functions for the fitted camera, the transition and the start slide (Vitest), a camera override and a hidden-interface flag in the scene, the laser drawn by the presentation, the key binding of the shortcut and the presentation keys in `key-bindings.ts`, the Help table, the dictionaries, the highlighter pictogram `ui-highlighter.svg` (Lucide, ISC) in `assets/pictos/`.
- Host: `HostAdapter.setFullScreen(on)` and `HostAdapter.onFullScreenLeft(listener)`, a new `present` member of `HostCommand`; the web host (Fullscreen API), the desktop host, the preload, the IPC handlers and the `leave-full-screen` relay of `electron/`, the two View menu entries and their labels.
- Tests: Vitest (fit, transition, start slide, key table, host command parse, IPC handler, menu template, dictionaries), Playwright `e2e/presentation-mode.spec.ts` and the scenarios of the modified specs in their files, the desktop smoke (`e2e-desktop/presentation.spec.ts`; the gate runs with `--desktop`).
- Docs: decision record `docs/decisions/NNNN-presentation-mode.md` and its row (at apply); `assets/pictos/README.md` row.
