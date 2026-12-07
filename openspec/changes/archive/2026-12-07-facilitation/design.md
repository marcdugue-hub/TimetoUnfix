# Design

## Context

See proposal.md (Why). Current state, observed in the code after `presence` (decision 0116):

- `crates/board-server/src/protocol.rs`: incoming `patch`, `cursor`, `select`; outgoing `welcome` (with `color`, `cursorMs`), `patch`, `cursor`, `peers`, `error`. `lib.rs::receive` sends `cursor` and `select` to `presence::receive` under the room lock (never numbered, stored nor logged); every text frame first takes a token of the connection's bucket, and `presence::is_presence` makes a bucket refusal of a presence frame silent.
- `room.rs`: `Participant` holds `role` (`Role::Guest(pages)` / `Role::Reader(pages)`: the pages of its link), `link` (`guest` / `reader`), `name`, `account`, `color`, `page`, `held`. `Participant::view()` is the link's pages (all pages for an owner and for a role of a trusted address); `view.rs` filters the welcome and every patch through it; `rights::allowed` checks a patch against the role's pages. `Room::set_link_pages(kind, pages)` gives the participants of a link their new pages and a new welcome, and sends `peers`.
- `links.rs::set` writes a link's pages with `store.set_link(board, kind, pages, token)` (the token is kept when the link exists) then calls `Room::set_link_pages`.
- The page: `src/app/collab/client.ts` (`OnlineClient`, the only WebSocket; `onPresence`), `protocol.ts`, `presence.ts` (`Peer`); `src/app/presentation/mode.ts` (`PresentationMode`: `start(from)`, `end(left)`, its keys in `listen()`), `PresentButton.tsx`; `BoardPage.tsx` wires them. The pages spec already gives a guest a page list of its shared pages only (`pages`, "The page list of a guest or a reader offers no page operation").
- e2e harness: `e2e/helpers/auth.ts` (signed-in server with the fake provider), `e2e/helpers/links.ts` (`ownerOn`, guests by link with a name), `e2e/presence.spec.ts` as the model of a multi-context test.

The `unfix-model` skill was not needed: nothing of this change depends on unFIX semantics or on the visual norm (no shape is drawn or changed).

## Goals / Non-Goals

**Goals:**
- One facilitator per board, chosen by an owner's toggle; every participant follows its page; the pages it leads to become shared, durably, with the guests and readers present.
- A presentation started by an owner is shown to everyone, slide by slide, without sharing the slide pages.
- Every new message checked by the server (role, page, rate); the server only orders, relays and stores links.

**Non-Goals:**
- Following the facilitator's camera or zoom, a "raise hand", a chat, a timer, a participant who opts out of following.
- The highlighter strokes and the laser of the presenter on the followers' screens.
- The desktop app and a local page: no facilitation, no `HostAdapter` function (the feature lives in the web page and the server; the desktop app never opens a connection).

## Decisions

### D1. Wire messages (JSON text frames, as today)

Page → server:
- `{"t":"lead","on":true|false}`: the owner turns leading on or off.
- `{"t":"goto","page":"<page id>"}`: the facilitator's current page, sent right after `lead` on, and on each change of its current page while it leads and does not present.
- `{"t":"present","frame":"<frame id>"|null}`: the presenter's current slide, sent at the start and at each change of slide; `null` at the end.

Server → page:
- `peers` entries gain `"lead": true` on the facilitator's entry (absent otherwise).
- `{"t":"goto","from":"<participant>","page":"<page id>"}`: to every participant but the facilitator.
- `{"t":"slide","from":"<participant>","frame":"<frame id>","n":<1-based>,"total":<slides>}`: to every participant but the presenter; `{"t":"slide","frame":null}` at the end. `n` and `total` come from the document's whole sequence (`Room.doc.presentation`), never from the sender.
- The welcome gains `slide: { frame, n, total }` while another participant presents (absent otherwise), so that a participant who joins or joins again follows at once and a page joined again after the end knows it ended.

Alternative rejected: deriving the facilitator's page from its `cursor` messages. A page change without a pointer move would not be followed, and a cursor is throttled and dropped silently.

### D2. Server state (`facilitation.rs`, pure, unit tested)

`Room` gains `leader: Option<String>` (participant id) and `presenting: Option<Presenting { by: String, frame: String }>`. `Participant` gains `slide: Option<String>`: the page lent to it for the presentation. `Participant::view()` becomes the link's pages plus `slide` (an owned `Option<Vec<String>>`, or a `Cow`); `rights::allowed` keeps the role's pages only, so a lent page is seen and never written (`forbidden`).

Functions (each validates before any change and returns what to send; a message that fails is dropped silently and changes nothing):
- `lead(room, from, on) -> bool`: ignored for a guest or a reader; `on` makes `from` the leader (taking over), `off` clears it when `from` leads. True when the leader changed (`peers` to everyone).
- `goto(room, from, page) -> Option<Vec<&'static str>>`: ignored unless `from` is the leader, the page is in the document and no presentation runs; gives the link kinds (`guest`, `reader`) that have a connected participant whose link does not share the page.
- `present(room, from, frame) -> Option<Vec<String>>`: ignored for a guest or a reader, for an owner while another presents, for a frame that is not in `doc.presentation`, and for `null` from anyone but the presenter. Sets or clears `presenting`, sets `slide` of every participant of a link whose link does not share the frame's page (and clears it on the end), and gives the ids whose view changed (they need a new welcome).
- `left(room, id)`: the leader leaving clears `leader`; the presenter leaving ends the presentation as `present(null)` does.

`facilitation.rs` reads the document through `board_model` only (pages, shapes, `presentation`); `board-server` still never depends on `board-core` (`layering.rs`).

`lib.rs::receive` dispatches the three tags. `goto`: under the lock, `facilitation::goto`; for each kind returned, the lock is dropped, the page is added to the stored link by one new store function `add_link_page(board, kind, page) -> Vec<String>` (read and write in one SQLite transaction under the store's connection lock, in `spawn_blocking`; it keeps the token and returns the link's pages), the lock taken again and `Room::set_link_pages(kind, pages)` called (it sends the new welcomes); then the `goto` message is queued for every other participant, after the welcomes, so that the page is there when it arrives. A link is never written with a page removed. `present`: a new welcome to each id returned, then `slide` to everyone but the presenter. Leaving (end of `participate` and every close) calls `left` and sends what changed. A join during a presentation sets the joiner's `slide` page before its welcome, and the welcome carries the current slide (D1). None of these touch `seq`, `dirty`, the history or the log; only the link write touches the store, and its log line `link-set` is the existing one (no name, no token).

### D3. Rate and validation

Every frame still takes a token of the connection's bucket before it is parsed. `presence::is_presence` also answers true for `lead`, `goto` and `present`: a bucket refusal of one of them is dropped silently (nothing to take back, the next one supersedes it). The sender, its role and its link always come from the connection; serde ignores any other field. A frame larger than `max_message_bytes` is refused as today. No new configuration field: the existing rate and size limits bound the new messages.

### D4. The page model and the client (`src/app/collab/facilitation.ts`, Vitest first)

Pure functions: `leaderOf(peers, self)` (the facilitator's entry other than self, with its display name through `displayName` of `presence.ts`), `selfLeads(peers, self)`, `slideOf(message)` (`{ frame, n, total } | null`), and `shouldGoto(state)` (leading, not presenting, current page changed since the last `goto`).

`OnlineClient` gains `lead(on)`, `present(frame | null)` (owner only; nothing for a guest or reader), and `onFacilitation(listener)` with `{ leader, selfLeads, slide }`. On each delta while it leads, not presenting, it sends `goto` when the current page changed. On `goto` it calls `gateway.switchPage(page)` when the page is in `gateway.pages()` (the welcome that brings a newly shared page comes before). On `slide` it updates the state for the views. On a lost connection the slide is kept (the presentation stays on its last slide); a new welcome sets the slide from its `slide` field, and a welcome without one ends a followed presentation. The follow status comes back with the first `peers`.

Choices of the apply (Part B1): `leaderOf` gives the facilitator's `Peer` entry and the view names it with `displayName` (the client holds no dictionary). Whether the page leads is read from the server's `peers` (`selfLeads`), never kept as a local flag: an owner whose lead another took over stops sending `goto` at the `peers` that says so. `lead(true)` sends the `goto` of the current page at once, without waiting for that `peers`. The Lead button shows for any page joined as an owner (the client's role), not only a signed-in one.

### D5. The presentation of a follower (`src/app/presentation/mode.ts`)

`PresentationMode` gains a follower mode: `follow({ frame, n, total })` starts the presentation on that frame when it does not run (asking the browser for full screen: with no user gesture the browser refuses, and the presentation runs in the window, as `presentation` already allows) and goes to it with the document's transition when it runs; the readout and the announcement use `n` and `total` from the server. In follower mode the navigation keys, the click and Escape do nothing, and leaving full screen does not end it; `stopFollowing()` ends it and gives the session back (the existing `end`). The presenter's mode gains an `onSlide(frame | null)` option that `BoardPage` wires to `client.present`. A guest or a reader has no Presentation button (archived spec `sharing`), so no Present button, and the shortcut does nothing (`present()` checks `client.role()`).

### D6. The views (`src/app/facilitation/`, no network)

- `LeadButton.tsx`: a toggle button (`aria-pressed`) named "Lead the workshop" in the top bar, before the list of participants, for an owner of an online board only.
- `FollowStatus.tsx`: a text "Following <name>" (`role="status"`) next to the list of participants while another participant leads.

They receive data and callbacks from `BoardPage.tsx`; `src/layering.test.ts` gains "keeps the facilitation views from the network": no `fetch`, `WebSocket` nor import of a value from `src/app/collab/` in `src/app/facilitation/` (types only). The layering rules of AGENTS.md hold: the page reaches the server only through `src/app/collab/`, and the core only through the gateway. No new crate, no new dependency.

### D7. Test levels

A scenario whose THEN is about the server (a stored link, a message received, a `peers` content, an error code) is a `cargo test -p board-server` test in `crates/board-server/tests/facilitation.rs` (helpers of `tests/common` and the link helpers of `tests/links.rs`); the pure functions of `facilitation.rs` have inline unit tests. Pure logic of the page first in Vitest (`src/app/collab/facilitation.test.ts`, `client.test.ts` with its fake socket). A scenario about the page is a Playwright test in `e2e/facilitation.spec.ts` on a signed-in server (`e2e/helpers/auth.ts`, `ownerOn` and guests by link of `e2e/helpers/links.ts`), owners named through the account menu as in `e2e/presence.spec.ts`. The i18n dictionary scenario is a Vitest test.

Undo: this change adds no gesture on the document (leading, following and presenting change no shape, page or link through the history; a link widened by following is a server record, not a step of anyone's history). The requirement "Facilitation is not an undo step" covers it with undo and redo e2e tests for the facilitator and for a follower.

### D8. Choices made without the owner (record in decision 0117)

- The facilitator is chosen by a toggle "Lead the workshop" of an owner, rather than every owner's page change moving everyone: with two co-owners, the second reading would make them fight. One facilitator per board; the latest owner who turns it on takes over. This keeps the brief's "any owner present, no designated role": nobody appoints the facilitator, it is no role of a link or an account, and any owner present takes it at any time.
- Starting to lead counts as a change of page: the participants are taken to the facilitator's current page, which becomes shared like any later one.
- The presenter is the facilitator of its presentation, whether or not it leads: the brief's "follows the facilitator's slides" and "ends when the facilitator stops it" are read as the owner who presents. Presenting does not take the lead, and the lead does not move the slides. The presentation also ends when the presenter leaves the board (no one left to stop it).
- Only the page is followed, not the camera; a follower keeps its own camera of each page.
- "Shared with the guests and readers connected at that moment" is read as: the page is added to the guest link when one of its participants is connected, and to the reader link likewise (a link is the unit of sharing; a later visitor of that link sees the page too). A role of a trusted address (development only) sees every page already.
- During a presentation the slide page a follower does not share is lent to its view whole (the existing view and patch filtering of `view.rs`, extended by one page), not cut to the frame: the follower's board can then draw the slide with live edits and its pictures through the normal paths, and the presentation cover hides the rest. The page is never written to a link, cannot be changed by the follower, and leaves its board at the end. Cutting the page to the frame on the server would need geometry and a filter of every patch; rejected for frugality and simplicity.
- A follower cannot leave the presentation (keys and Escape do nothing, leaving full screen keeps it in the window): the brief says it ends for everyone when the facilitator stops it.
- A `goto` is ignored while a presentation runs (the presenter's slide changes switch its page without sharing).
- Online, a guest or a reader cannot present at all, even for itself.
- Invalid facilitation messages are dropped silently, like presence messages (no document change to take back).

Choices of the apply (Part B2): the archived spec `sharing` already hides the button of the Presentation panel from a guest and a reader ("A page joined as a guest or a reader SHALL NOT show ... the button of the presentation panel"), so their Present button is out of reach. The apply keeps the archived rule (the stronger one: no way to the button at all) and no disabled Present button nor tooltip "Only an owner can present" is built (it could never be seen). After the review, the `presentation` delta describes this built behaviour (scenario "A guest cannot present": no Presentation button, no Present button, the shortcut starts nothing) and the `i18n` delta names no tooltip. To confirm by the owner (decision 0117).

## Owner flags (decision 0117, to confirm)

- **Following widens the link itself.** The brief asks that the page become shared "durably" with the guests and readers connected at that moment. A guest or a reader has no identity beyond its link (a name and a token, no account), so the only durable record of their access is the link; the page is therefore added to the guest link (and the reader link) when one of its participants is connected, and every later visitor of that link sees it too. This is the narrowest durable reading: only the links that have a connected participant are widened, only by the page led to, never by a goto during a presentation, and nothing is unshared. A per-connection reading (the page shared for those connections only, lost at their next join) would not be durable; the owner may still choose it.
- **A lent slide page is lent whole.** The brief says that followers see the slides' content without the underlying pages being shared. The follower's browser receives the whole page holding the slide (its shapes outside the frame, its name, its pictures) for the time of the presentation, hidden by the presentation cover and the page list but readable in the developer tools. Cutting the page to the frame would need geometry and a filter of every patch on the server (against the owner's frugality constraint) and does not fit this change. A cheap partial mitigation, not built unless the owner asks: send a lent page with an empty name.

Answers of the owner (2026-12-07):

- Following widens the link durably: accepted as built.
- A guest or a reader has no Present button (no tooltip, no disabled button): accepted as built.
- Masking the lent slide page (an empty name, or cutting it to the frame): follow-up issue #280, not part of this change.

## Risks / Trade-offs

- [A follower's page holds the whole slide page during the presentation; a curious guest could read it in the developer tools] → recorded in D8 as a choice; the page is lent only while the presentation runs and is never written; cutting to the frame is a later change if the owner asks.
- [The link write happens outside the room lock] → two quick `goto` to different pages could lose one page if each read the link then wrote it separately; `add_link_page` reads and writes in one transaction, so concurrent additions never lose a page. A Share dialog change racing with a `goto` is last writer wins, as two Share dialogs already are.
- [The leader may change, or a presentation start, while the links are widened outside the room lock] → `send_goto` rechecks under the lock, after the store write, that the sender still leads and no presentation runs, and drops the `goto` otherwise (fix of the review, pinned by the room-level test `send_goto_rechecks_the_leader_under_the_lock`: a race over sockets cannot be tested without sleeps). The page already written to the link stays shared, as a page led to always does.
- [A follower could hold an element of a page it is only lent] → a selection counts only on the pages of the sender's own link, never on a lent page; when a lent page is taken back, the follower's hold and pointer page on it are released and the list of participants is sent again (fix of the review).
- [Full screen needs a user gesture] → a follower's presentation runs in the window until the follower presses F11 or the browser's control; allowed by `presentation`.
- [A frame deleted while it is presented] → the presenter's mode already moves to another slide or ends; the server follows the presenter's next `present`.

## Migration Plan

No data migration: the link pages are the existing records. An old page on a new server ignores `goto`, `slide` and the `lead` flag; a new page on an old server receives none and shows no follow status.

## Open Questions

None that changes what gets built; the choices above go to decision 0117 for the owner's review.
