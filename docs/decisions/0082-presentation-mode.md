# 0082 — Presentation mode: the sequence played full screen, as page state

- **Date**: 2026-11-12
- **Status**: Accepted pending the owner's review (owner's brief of issue #151)
- **Change**: `presentation-mode` (issue #151, UI batch 2026-11-05)
- **Builds on** the sequence and the transition setting of `presentation-sequence` (0081), the
  frames of `frames` (0080), the laser pointer of `new-document-laser`, the typed command channel
  of `language-menu` and `pages-ui`, the desktop shell (0017, 0018).

## Context

The sequence of slides existed, with a Present button that did nothing. The owner decided on
2026-11-04 how the presentation starts, how it shows a slide alone and full screen, how it moves
through the slides and animates, how it points (laser) and highlights, and how it ends.

## Decisions

1. **Page state only (design D1).** A `PresentationMode` controller in `src/app/presentation/`
   owns the running presentation: the slide, the transition, the highlighter and its strokes, the
   snapshot of the page and the focus. It reaches the board only through the gateway: the existing
   `switchPage` input (session state) and a new **view override** of the scene, which draws the
   camera group under the view of the slide and hides the layers of the editor, with no input to
   the core. The editor camera, the selection, the armed tool, the document and the history are
   never touched, so the end gives the session back by construction. Nothing in the core, the
   model or the file changed.
2. **The shortcut is Cmd+Enter on macOS, Ctrl+Enter elsewhere (design D2)**: free in the core
   (matched before it, since the core opens the selected shape on Enter whatever the modifiers),
   in the browser and in the menus; it belongs to an open text and to a field, as every page key.
   F5 (reload, dictation key) and Cmd+Option+P (Option types a character, Ctrl+Alt is AltGr) were
   rejected. The View menu gains **Present** (shows `CmdOrCtrl+Enter`, does not register it) and
   **Present from here** (no key), through the typed command channel (`present`, `first` or
   `here`); the page ignores every command while a presentation runs.
3. **The laser (design D9)**: the trigger of the editor stays the toggle of the zoom cluster, which
   the presentation hides; the presentation draws the laser by itself, with no toggle: the dot and
   its trail follow the pointer, a press makes a ring (and goes to the next slide). `LaserPointer`
   gained a drawing-only use (`inputs: false`, `pointAt`, `pressAt`, `clear`). Starting turns the
   laser mode of the editor off. A key toggle (L) was rejected as a trigger the spec does not
   define; it stays a small change if the owner prefers it.
4. **Full screen in the host (design D11)**: `HostAdapter.setFullScreen(on)` answers whether the
   window was full screen before and never rejects; `onFullScreenLeft(listener)` tells the page
   when the window leaves full screen, whatever made it leave, and ends the presentation. The web
   host uses the Fullscreen API and swallows a refusal; the shell checks the boolean (`applyFullScreen`),
   acts on the window of the sender only, and relays `leave-full-screen` to that window's page
   (`relayFullScreenLeft`). A window already full screen stays so at the end.
5. **The highlighter (design D8)**: strokes in document units on the page of their slide, 18
   screen pixels wide at the zoom of the slide, drawn as paths in one group at 45 % opacity under
   the cover; never sent to the gateway, so never in the document, the history, the file or an
   export; E erases them, the end erases them.

## Tests

Vitest for the arithmetic (fitted view, transition, start slide, strokes, keys, Help table, host
and shell functions); Playwright `e2e/presentation-mode.spec.ts` and the scenarios of the modified
specs in their files; the desktop smoke `e2e-desktop/presentation.spec.ts`, whose full screen test
spies on the calls of the window and checks its state where the system can show it (a locked macOS
session never enters full screen).
