# 0116 - Presence: named pointers, a light selection lock and the list of participants

**Status**: Proposed (owner's decisions of issue #240, 2026-12-02; change `presence`). Builds on 0101 (two products on one engine), 0102 (the board server), 0111 (owner sign-in) and 0112 (guest and reader links).

## Context

A live workshop needs to see who is there and what they are doing: each participant's pointer, which elements someone is working on, and who is present. The owner wants all of it ephemeral (never stored, never numbered, never undone) and the server frugal.

## Decision

- **D1. Wire messages** (JSON text frames): the page sends `cursor` (a page and a board position, or `page: null` off the board) and `select` (the whole selection, numbered `n` from 1 per connection); the server sends `cursor` (with `from`) to the others who see that page, and `peers` (every participant: name, role, colour index, page, held ids, last `n`) to everyone on a join, a leave, a change of page and a change of holds, filtered through the receiver's view. The welcome gains `color` and `cursorMs`. Presence never goes through patches, numbering, the store, the history or the log.
- **D2. Throttle**: `cursor_interval_ms` (default 50). The page sends a trailing throttled position (first at once, the last of an interval at its end) one interval plus a margin (a fifth of it, at least 10 ms) apart; the server relays at most one per participant and interval and drops the others silently. Every presence frame takes a token of the connection's bucket (`max_messages_per_second`); a presence frame refused by the bucket is dropped silently.
- **D3. Colours**: the server gives an index 0 to 7 (the first free, else the rank modulo eight); the page draws its own palette of eight colours readable under a white label.
- **D4. Server state** (`presence.rs`): colour, page, held ids, last `n`, last position instant and last message instant per participant. The first selection wins; a reader holds nothing; a guest holds and sees holds on its shared pages only; invalid presence messages (unknown page, page outside the sender's view, older `n`, non-finite or absurd position) are dropped silently. A patch that touches an element another participant holds is refused with `held` and the board. A hold ends on deselect, leave, close, or after `selection_hold_seconds` (default 120) without any message.
- **D5. The core refuses locally**: the session input `SetHeld { ids }` makes the held elements unselectable (a press on one selects nothing, marquee and Select all leave them out) and unchangeable (a step that touches one is taken back whole, an undo or redo that would change one runs on a copy and stays on its stack). `ClearSelection` drops the selection with no step, for a hold the server ended.
- **D6. The page** (`src/app/collab/presence.ts`, `client.ts`): pure functions for initials, names, order, the "+N" avatar, the held ids of the others and the kept selection; the client sends the patch of a step before its `select`, gives the core the ids the others hold on the current page, hides the pointers and holds of the others on a lost connection (the list stays), and sends its selection again after a new welcome.
- **D7. The views** (`src/app/presence/`, no network, types only from `src/app/collab/`): the list of participants in the top bar, the pointers in an overlay placed with the camera, the lock pill "Selected by <name>" above the held element.
- **D8. Names and privacy**: the owner's display name or the guest's name, known to the server in memory only; fallback by role; never stored nor logged.
- **D9. Test levels**: server scenarios in `cargo test -p board-server`, the core input in `cargo test -p board-core`, the page model and client in Vitest, the page scenarios in `e2e/presence.spec.ts` on a signed-in server.

## Choices made without the owner (to confirm)

- The hold timeout counts from the holder's last message of any kind, 120 s by default; on expiry the holder's page drops its selection.
- A held element is not selectable at all by the others (rather than selectable and inert).
- A reader's pointer is shown and a reader is listed; a reader holds nothing.
- The list shows seven avatars and "+N" beyond eight participants.
- Positions beyond the interval and invalid presence messages are dropped silently (no error, no board back).
- Deselecting is a click on the empty board: Escape keeps the selection in this editor (the delta spec says so).

## Consequences

- Two configuration fields (`cursor_interval_ms`, `selection_hold_seconds`), documented in `board-server.example.toml`; no schema change, nothing stored.
- Traffic: at 20 positions a second per participant relayed to N - 1 others, 20 participants make at most 7 600 small frames a second per board; the server does a timestamp check and a queue push per frame. A slow link could fill a participant's queue (it is then dropped as today); recorded as a risk.
- `board-core` gains `Input::SetHeld` and `Input::ClearSelection` (session inputs, never recorded).
- An old page ignores `peers` and `cursor`; a new page on an old server shows no presence.
