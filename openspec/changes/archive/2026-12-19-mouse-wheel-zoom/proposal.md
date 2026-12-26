# Proposal

## Why

Diagram editors commonly zoom with the mouse wheel, but TimeToUnfix always pans with it, which suits a trackpad and frustrates mouse users (issue #363, part of #362). Guessing the device from wheel events proved unreliable, so the owner chose an explicit choice between Trackpad and Mouse navigation, plus the temporary Hand gestures that mouse users expect (Space and a drag, a middle-button drag).

## What Changes

- Two adjacent icon buttons, Trackpad and Mouse, open the bottom-right navigation cluster, before the zoom controls; the laser toggle still closes it. Exactly one is pressed; the other is muted but enabled, with a localized name and tooltip, and a keyboard-operable pressed state.
- Trackpad is the default. The choice is stored in the local profile (all boards, new and reopened windows), is not part of the document, is not sent to other participants, and changing it leaves the camera, the selection and the armed tool as they are.
- Trackpad mode keeps today's wheel behavior: scrolling pans on both axes, pinch and Ctrl with the wheel zoom about the pointer. Mouse mode zooms about the pointer on any vertical wheel input, with or without modifiers, with the existing Ctrl and wheel response and the 5 %–800 % bounds; horizontal-only input does nothing. No device detection.
- Holding Space on the board turns on a temporary Hand: an open hand cursor, a closed hand while dragging, the view follows the pointer, and canvas objects receive nothing; releasing Space restores the prior tool and cursor (after the running pan ends). Space keeps its normal role in texts, fields, dialogs, menus and focused controls.
- A middle-button drag over the board pans in both modes, without Space, with the closed hand cursor, and selects, moves or opens nothing; the browser's autoscroll and the Linux middle-click paste are suppressed for that gesture.
- Every pan and zoom stays local camera state: no document change, no patch, no undo step; switching the mode is not an undo step either. Recorded sessions and files replay as before.
- Wheel, Space and middle-button navigation work on tablets, phones with a mouse, view-only boards and online readers, and for a participant following a facilitator outside a presentation; they do nothing during a presentation, presented or followed.
- The Help dialog's Camera group documents the navigation choice, Space and a drag, and the middle-button drag, in English and French. New review screens capture both modes and the temporary Hand.

## Capabilities

### New Capabilities

### Modified Capabilities

- `board-interaction`: the Camera requirement gains the two navigation modes; new requirements for the temporary Hand (Space) and the middle-button pan; the presentation, every-device rules and the followed participant are clarified for the new gestures.
- `zoom-controls`: the cluster opens with the Trackpad and Mouse buttons; their state, storage and naming; the number follows a Mouse-mode wheel zoom; navigation is camera state and never an undo step.
- `laser-pointer`: the camera rules of the inert board follow the navigation mode and the temporary Hand.
- `help-dialog`: the Camera group lists the navigation choice, Space and a drag, and the middle-button drag.
- `i18n`: the navigation buttons, tooltips and Help rows are named in both languages.
- `review-screenshots`: the navigation screens are declared.

## Impact

- Page only: `src/app/board/gateway.ts` (wheel routing, Hand and middle-button pan through recorded `setCamera` inputs, cursor), new pure modules for the wheel rule, the Hand state and the stored preference (Vitest), `src/app/ZoomControls.tsx`, `src/app/BoardPage.tsx`, `src/app/laser/LaserPointer.ts`, `src/app/presentation/mode.ts`, the Help table `src/app/help/shortcuts.ts`, `src/i18n/` and two pictograms in `assets/pictos/` (Lucide `touchpad` and `mouse`, ISC) with their README rows.
- No Rust change, no new input type, no file format change: a Mouse-mode zoom is recorded as the existing Ctrl and wheel input, so parity fixtures and old files replay unchanged.
- No shell-specific part: the preference lives in the renderer's local storage, shared by the desktop and web builds; nothing goes through the HostAdapter, the server or the codec.
- Gates before merge: replay fixtures, the full Chromium and fluidity suites, the full Electron suite, native middle-click on the desktop platforms available, and screenshots of both modes and the Hand in English and French.
