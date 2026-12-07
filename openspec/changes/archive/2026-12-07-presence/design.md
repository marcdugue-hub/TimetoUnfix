# Design

## Context

See proposal.md (Why). Current state, observed in the code after `online-import-export` (decision 0115):

- `crates/board-server/src/protocol.rs`: one incoming message, `{"t":"patch"}`; outgoing `welcome`, `patch` (numbered) and `error`. `lib.rs::participate` takes a token of the connection's bucket (`max_messages_per_second`) for every text frame, then `receive` parses, checks the rights (`rights::allowed`), validates, numbers (`Room::accept`), broadcasts through each participant's view (`view.rs`) and marks the room dirty for the snapshot (`changed`). A refusal sends the error then the board (`Room::refuse`).
- `room.rs::Participant` holds the queue, seed, role, upload key, the owner's account name, the link kind and the guest's name (memory only, never stored nor logged).
- `crates/board-core`: `Input::SetReadOnly` is session state; while read-only, `Editor::handle` runs an input on a copy and gives the document and history back when it changed something. The owner's lock (`lock.rs`) filters locked ids out of gestures (`editable`) and reverts steps touching them (`guard`).
- The page: `src/app/collab/client.ts` (`OnlineClient`, the only WebSocket), `protocol.ts` (wire types), `BoardPage.tsx` (top bar with the account menu and Share button), `src/app/laser/` (an overlay drawn over the board, the model of a page-level pointer).
- The e2e harness of signed-in owners and links: `e2e/helpers/auth.ts` (a server of its own with the fake provider), `e2e/helpers/links.ts` (`ownerOn`, guests by link with a name).

The `unfix-model` skill was not needed: nothing of this change depends on unFIX semantics; the presence colours are drawn on the overlay only, never on a shape.

## Goals / Non-Goals

**Goals:**
- Named cursors, a light selection lock enforced by the page and by the server, and the list of present participants, all ephemeral.
- Server frugality: presence is relayed, never computed nor stored; its two limits live in the configuration file.

**Non-Goals:**
- Following the facilitator (#241), a chat, a "raise hand", idle or away states, cursors of a participant during a presentation of another.
- Showing what a participant edits in a text before it is committed, or its selection outline: the lock badge is the only sign of a selection.
- The desktop app and a local page: no presence, no `HostAdapter` function (the whole feature lives in the web page and the server; the desktop app never opens a connection).

## Decisions

### D1. Wire messages (JSON text frames, as today)

Page → server:
- `{"t":"cursor","page":"<page id>","x":<f64>,"y":<f64>}`: the pointer at board coordinates on that page; `{"t":"cursor","page":null}` when the pointer leaves the board.
- `{"t":"select","n":<u64>,"page":"<page id>","ids":["<shape id>", …]}`: the whole selection after a change of it, `n` counting up from 1 per connection; `ids` empty on deselect.

Server → page:
- `{"t":"cursor","from":"<participant>","page":…,"x":…,"y":…}` (or `page: null`), relayed to the other participants who see that page (D4).
- `{"t":"peers","peers":[{"participant","name"?,"role","color","page"?,"held":[ids],"n"}]}`: the whole list, sent to everyone on a join, a leave, a page change seen in a cursor message, and a change of holds. `name` is the owner's account name or the guest's name, absent otherwise; `page` and `held` are filtered through the receiver's view (an unshared page becomes absent, its held ids are dropped); `n` is the number of the last `select` the server took from that participant. The list stays small (at most `max_participants_per_board` entries).
- The welcome gains `color` (0 to 7) and `cursorMs` (the configured interval); a `peers` message follows each welcome.

Alternative rejected: patches with a presence flag. They would go through numbering, rights and the snapshot path; the brief wants presence out of all of them.

### D2. Throttle (cursor interval)

`cursor_interval_ms` (default 50, i.e. 20 positions a second) in `Config`. The page sends at most one position per interval, keeping the latest one and sending it at the end of the interval (a trailing throttle, so the final position always arrives). The server keeps per participant (that is, per connection: a participant is one connection) the instant of the last relayed position and drops, silently, any position that comes earlier than one interval after it: no error, no board back. Every text frame, presence included, still takes a token of the connection's bucket (`max_messages_per_second`, 50 by default) before it is parsed, as today: the bucket is the flood guard of the connection, and a client that ignores the throttle cannot make the server parse more than the bucket allows. A `cursor` or `select` frame refused by the bucket is dropped silently (no `rate-limited`, no board back: the next one supersedes it); a patch refused by the bucket gets `rate-limited` as today. The example configuration file says that `1000 / cursor_interval_ms` must stay well below `max_messages_per_second` (20 against 50 by default), so that cursors leave room for patches. A frame larger than `max_message_bytes` is refused as today.

### D3. Colours

`presence::color(room)`: the first index 0..7 no participant of the room holds, else `joined % 8`. Stored in `Participant.color`. The page maps an index to a colour of its own palette of eight (`src/app/presence/colors.ts`: `#d93f3f`, `#2f7de1`, `#1e9e5a`, `#c2410c`, `#8e4ec6`, `#0e8a9a`, `#b8860b`, `#d6409f`), chosen for a white label to read on them; the server never sends a colour value, only its index.

### D4. Presence state on the server (`presence.rs`, pure, unit tested)

`Participant` gains `color: u8`, `page: Option<String>` (the page of its last cursor or select), `held: BTreeSet<String>`, `select_n: u64`, `last_cursor: Option<Instant>`, `last_seen: Instant` (any message). Functions:
- `claim(room, from, n, page, ids) -> bool`: ignored (returns false) for a reader and for a guest on a page outside its view; else `held` becomes the ids of `ids` that the page holds and no other participant holds (the first selection wins), `select_n = n`; true when the list changed.
- `holder(room, page, id) -> Option<&str>`.
- `peers_for(room, viewer) -> Utf8Bytes`: the `peers` message through the viewer's view.
- `expire(room, now, hold) -> bool`: clears `held` of every participant whose `last_seen` is older than `selection_hold_seconds`.

Validation of the presence messages (`presence.rs`, before any state change; a message that fails it is dropped silently and changes nothing):
- identity: an incoming `cursor` or `select` carries no `from`, name, role nor colour; the server takes all four from the connection, and the parser ignores any such field (serde drops unknown fields), so a participant cannot speak for another nor choose its colour;
- page: `page` must be a page of the document and inside the sender's view (`view.rs`); a guest's position or selection on a page outside its links is dropped, so it never reaches a `peers` nor a relay;
- `cursor`: `x` and `y` finite (serde refuses `NaN`; an infinite or absurd value beyond ±1e9 is dropped);
- `select`: `n` greater than the last `select_n` (an older or replayed one is dropped); `ids` at most `max_shapes_per_document` entries, and only ids of that page count (D4 `claim`).

`receive` (lib.rs) dispatches on the tag: `cursor` → validation, throttle, `page` updated (a change of page sends `peers`), relay through each receiver's view; `select` → validation, `claim`, `peers` to everyone if changed; `patch` → as today, plus, after `rights::allowed` (so that a guest learns nothing of a page it cannot write: it gets `forbidden` there, never `held`) and before `validate`, a check that no op names a shape held by another participant (`Put`, `Delete`, `Order` by id; `Group`/`Ungroup` by their member ids) → `refuse(from, "held")`. A holder deleting its own held shape drops it from `held` after `accept`. None of these touch `seq`, `dirty`, the store, the history or the log (no log event for presence at all; `join` and `leave` log lines are unchanged and hold no name).

Leave (end of `participate`) and every close (`revoke`, `close_owner`, `close_unshared`, `close_all`) remove the participant and its holds; the room sends `peers` to those left. The timeout: `participate`'s `select!` gains a tick every second that calls `expire` under the room lock and sends `peers` when it changed. The holder's page learns its loss from `peers` (D6).

### D5. Local refusal in the core: `Input::SetHeld`

A session input `SetHeld { ids: Vec<ShapeId>, t }` (`crates/board-core/src/input.rs`, handled in a new `editor_held.rs`), never recorded, never in the document nor the file. The editor keeps `held: BTreeSet<ShapeId>`:
- a press whose topmost hit is a held element selects nothing and starts no gesture (no move, no marquee, no text edit), and the current selection is cleared as on a press on the empty board;
- marquee and Select all leave held ids out; `SetHeld` removes newly held ids from the selection and from text editing;
- the step guard of `lock.rs` treats a held id like a locked one, but whole: a step that changes, deletes, reorders or regroups a held id is taken back whole (`Entry::revert`) and records nothing;
- undo and redo: when the entry to undo or redo touches a held id, the input runs on a copy like the read-only path of `Editor::handle` (document and history given back), so the step stays on its stack and can be undone once the hold ends.

The gateway gains `setHeld(ids)`; `OnlineGateway` (client.ts) gains it too. Rejected: refusing only on the server and letting the board come back (the brief says refused locally; a round trip would flash the move).

### D6. The page: model and client (`src/app/collab/presence.ts`, Vitest first)

Pure functions: `initials(name)`, `displayName(peer, t)` (fallback by role), `ordered(peers, self)` (self first, then join order, which is the participant id order: ids are numbered), `visible(peers, max = 8)` (seven and "+N" beyond eight), `heldByOthers(peers, self, page)` (ids → holder), `keptSelection(selection, self entry, lastSentN)` (when `self.n === lastSentN`, the selection minus what the server did not give: the first-wins race and the timeout), and a `Throttle` (trailing, injected clock).

`OnlineClient` gains: on each delta whose selection changed (compared with the last sent one), a `select` message (not for a reader); pointer positions from `BoardPage` through `client.cursor(page, x, y | null)` throttled; on `peers`, it stores the list, calls `gateway.setHeld(ids held by others on the current page)`, and when its own entry answers its last `select` with fewer ids, it sets the gateway selection to the kept ids; on `cursor`, it stores the pointer. It exposes `onPresence(listener)` with `{ self, peers, cursors }` for the views. On a lost connection the cursors and holds of others are cleared (`setHeld([])`), the list kept; after the new welcome, the selection is dropped (the server released it) and the next `peers` rebuilds everything.

### D7. The views (`src/app/presence/`, no network)

- `PresenceList.tsx`: a `role="list"` named "Participants" at the right of the top bar, before the account menu; avatars `role="listitem"`, `aria-label` the name (+ " (you)"), initials as text, background the colour.
- `CursorLayer.tsx`: an SVG overlay like `LaserLayer.tsx`, placed with the camera, one arrow and a label per pointer on the current page, `aria-label` the name; constant screen size.
- `HoldBadge.tsx` (in the same overlay): a pill above the top-right corner of the held element's box, the `ui-lock.svg` pictogram (already in `assets/pictos/`, Lucide, ISC) and the name, in the holder's colour, named "Selected by <name>". The box comes from the gateway (the outlines it already gives for a shape id).

They receive data and callbacks from `BoardPage.tsx`; `src/layering.test.ts` gains "keeps the presence views from the network": no `fetch`, `WebSocket` nor import of a value from `src/app/collab/` in `src/app/presence/` (types only). The layering rules of AGENTS.md hold: the page reaches the server only through `src/app/collab/` (`client.ts`), and the core only through the gateway.

### D8. Names and privacy

The name shown is the owner's account name or the guest's name the server already holds in memory (decisions 0111, 0112); a reader and a participant of a trusted address without account have none (fallback by role, translated on the page). Names reach the other participants of the same board only, are never stored nor logged, and the repository holds only fictional names in tests ("Ada", "Bob", "Cleo", "G1"…).

### D9. Test levels

A scenario whose THEN is about the server (a relayed count, a `peers` content, an error code, a stored row, a default) is a `cargo test -p board-server` test in `crates/board-server/tests/presence.rs` (helpers of `tests/common`); `config.rs` defaults in `tests/config.rs`. A scenario about the page is a Playwright test in `e2e/presence.spec.ts` on a signed-in server (`e2e/helpers/auth.ts`, `ownerOn` and guests by link of `e2e/helpers/links.ts`), with an owner whose display name is set through the account menu. Pure logic first in Vitest (`src/app/collab/presence.test.ts`), the core input in `cargo test -p board-core`. The pointer is moved with `page.mouse.move`; positions are compared in board coordinates through the e2e hook.

### D10. Choices made without the owner (record in decision 0116)

- The hold timeout counts from the holder's last message of any kind (cursor, select, patch), 120 s by default; on expiry the holder's page drops its selection.
- A held element is not selectable at all by the others (rather than selectable and inert): simpler, and no toolbar offers a command that would be refused.
- A reader's pointer is shown and a reader is listed; a reader holds nothing.
- The list shows seven avatars and "+N" beyond eight participants.
- Positions are dropped silently by the server beyond the interval (no `rate-limited`), since they are superseded by the next one; presence frames still take a token of the connection's bucket (D2).
- An invalid presence message (unknown page, page outside the sender's links, older `n`, non-finite position) is dropped silently rather than answered with an error and the board: it carries no document change to take back.

- Deselecting is a click on the empty board: in this editor Escape ends a text or cancels a gesture and keeps the selection, so the scenarios that said "presses Escape" say "deselects (a click on the empty board)" (found during apply).
- The page drops its selection, when the server answers its last `select` with nothing (the timeout), through a session input `Input::ClearSelection` of the core (no step), since no other input clears the selection without a gesture (found during apply).
- The page sends its pointer positions at least `cursorMs` plus a margin (a fifth of the interval, at least 10 ms) apart, so that the network jitter never brings a trailing position to the server less than one interval after the last one it relayed, which the server would drop (found during apply: the last position of a short move was lost).

- Review fixes (found by the coordinator's review):
  - `claim` drops a `select` of more than `max_shapes_per_document` ids before any change (the D4 validation: nothing held, `n` not taken), looks the asked ids up in a set in one pass over the page's shapes, and returns true only when the sender's holds or page changed, so a repeated selection sends no `peers` (the client's `keptSelection` then keeps its selection, which is right: nothing was cut).
  - The Apply of the Properties dialog (`SetDocumentColors`, `ApplyDocumentStyle`) records through the guard of the holds (`record_unless_held`): a step that would recolour or resize a held element is taken back whole and records nothing, the same reading as every other guarded step (D5); it does not go through the guard of the lock, whose behaviour for the Apply is unchanged.
  - `Room::set_link_pages` releases the holds (and the page) of a participant of the link whose page the link no longer shares; the `peers` sent at its end carries the release.

None of these contradicts the brief of issue #240: "others cannot edit it while it is selected (their gesture is refused locally)" is met by a held element being neither selectable nor changeable on the other pages, and the timeout of the brief is `selection_hold_seconds`, counted on the server (the core has no clock).

## Risks / Trade-offs

- [A hold blocks another participant who did not notice it] → the badge names the holder; the timeout frees a forgotten selection; deselecting is one click on the empty board.
- [Race: two participants select the same element at once] → the server orders the `select` messages; the later page drops the element on the `peers` answer, before any gesture can be sent (a drag sent before the answer is refused with `held` and the board comes back).
- [Cursor traffic: 20 positions a second per participant, relayed to N−1 others] → at the default 20 participants, 7 600 small frames a second at most per board; the interval is configurable, the server does no work but a timestamp check and a queue push. A full queue drops the participant as today; cursor frames could fill it on a slow link → the client drops its own stale cursor positions (D6) and the server could be tuned later; recorded as a risk.
- [The core input `SetHeld` touches every gesture path] → it reuses the existing guard and the read-only copy, and has its own core tests.

## Migration Plan

No data migration: nothing is stored. The two configuration fields have defaults; `board-server.example.toml` documents them. An old page on a new server ignores the unknown `peers` and `cursor` messages (the client switches on `t`); a new page on an old server receives none and shows its own avatar only.
