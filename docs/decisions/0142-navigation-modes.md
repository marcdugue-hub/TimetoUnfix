# 0142 - The wheel follows an explicit navigation mode, and the Hand pans the camera

**Status**: Proposed (owner's decisions of issue #363, 2026-12-18; change `mouse-wheel-zoom`).

## Context

A mouse user expects the wheel to zoom, a trackpad user expects two fingers to pan. The page used to pan with the wheel and zoom with Ctrl and the wheel only. An earlier design guessed the device from the size and rhythm of wheel bursts; the owner dropped the guess for an explicit choice, and asked for a temporary Hand (Space and a drag) and a middle-button pan at the same time. The permanent Hand tool is issue #364.

## Decision

- **An explicit choice, no inference.** Two icon buttons, Trackpad then Mouse, open the zoom cluster (Lucide `touchpad` and `mouse`, ISC). Trackpad is the default. The mode alone decides what the wheel does: no device is guessed from the events, their sizes or their rhythm.
- **Mouse zoom is the existing Ctrl wheel input.** In Mouse mode the page sends the vertical delta as a `wheel` input with `ctrl` set and `dx` at 0 (`src/app/board/navigation.ts`, `wheelInput`); a horizontal-only delta sends nothing. The core, its pointer-anchored zoom, its ±100 clamp, its speed and its 5 %–800 % bounds are unchanged; no field is added to the input. A recorded session replays its wheel inputs as recorded, whatever the mode of the page that replays it.
- **The preference lives in the renderer's storage.** Key `ttufx.navigation` of `localStorage`, read once when the board page mounts, written on every choice; a missing, unknown or unreadable value gives Trackpad, and a blocked storage keeps the choice for the open page. Electron gives every window the same `app://` origin and profile, so a new window reads the same value. Nothing goes through the `HostAdapter`, the preload or IPC; nothing reaches the document, the file, the patches or the server.
- **The Hand is a page state that sends camera inputs.** A pure state machine (`src/app/board/hand.ts`) and a few listeners of the gateway: Space with the focus on the board arms the Hand (open hand cursor), a primary press then pans (closed hand), a middle press over the board pans in both modes. A pan sends recorded `setCamera` inputs, as a finger pan does: no document patch, no undo step, and it works on read-only boards, view-only phones and for online readers. A capture-phase `pointerdown` on the board root takes the presses of the Hand, so the board receives no click, double press, right press or creation. Space keeps its role in texts, fields, dialogs, menus and controls reached with the keyboard; a button that only holds the focus of a mouse click (a palette tile just pressed) gives Space to the board. A lost focus, a hidden page or a canceled pointer turns the Hand off. The laser leaves Space and the presses of the Hand to it; the presentation keeps consuming every input first.

## Consequences

- No change to the core, the input format, the file format or the parity fixtures.
- Shift and the wheel does nothing in Mouse mode on a browser that reports it as a horizontal delta (Chromium on Windows and Linux): the brief makes the mode, not the event, decide.
- The mode is not synced between windows already open; each window reads it when its board page mounts.
