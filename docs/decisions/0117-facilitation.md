# 0117 - Facilitation: one owner leads, every participant follows its page and its presentation

**Status**: Proposed (owner's decisions of issue #241, 2026-12-07; change `facilitation`). Builds on 0101 (two products on one engine), 0102 (the board server), 0111 (owner sign-in), 0112 (guest and reader links) and 0116 (presence).

## Context

A live workshop is led by one person: the participants should see the page the facilitator shows and its presentation, slide by slide, and the pages the workshop went through should stay shared with those who were there. The owner wants it without a designated role, frugal on the server, and with every message checked.

## Decision

- **D1. Wire messages** (JSON text frames): the page sends `lead` (on or off), `goto` (the leader's current page, at the start of its leading and at each change of page while it does not present) and `present` (the presenter's current slide, `null` at the end). The server marks the leader with `lead: true` in `peers`, sends `goto` to everyone but the leader and `slide` (frame, `n`, `total` from the document's sequence, never from the sender; `null` at the end) to everyone but the presenter; the welcome carries the current `slide` while another participant presents.
- **D2. Server state** (`facilitation.rs`, pure, unit tested): `Room.leader`, `Room.presenting`, and per participant the page lent for the presentation. A `goto` widens, outside the room lock and in one SQLite transaction (`add_link_page`), the guest link and the reader link that have a connected participant who does not see the page; the participants of that link get a new welcome before the `goto`. A lent page is in the view, never in the rights: a follower's patch on it is refused `forbidden`. Leaving clears the leader and ends the presenter's presentation.
- **D3. Rate and validation**: every facilitation frame takes a token of the connection's bucket and a refusal is silent; a `lead` or `present` of a guest or a reader, a `goto` of a non-leader, to an unknown page or during a presentation, a `present` of an unknown frame or of a second owner are dropped silently. No new configuration field.
- **D4. The page**: pure functions in `src/app/collab/facilitation.ts`; `OnlineClient` gains `lead`, `present` and `onFacilitation`; whether the page leads is read from `peers`, never kept locally. The welcome's `slide` drives the follow after a reconnection.
- **D5. The follower's presentation**: `PresentationMode.follow` and `stopFollowing`; a follower's keys, click and Escape do nothing and leaving full screen keeps it in the window; the presenter's mode reports each slide through `onSlide`. Online, a guest or a reader starts no presentation (the shortcut and the View menu check the role).
- **D6. The views** (`src/app/facilitation/`, no network, types only from `src/app/collab/`): the toggle "Lead the workshop" of an owner and the status "Following <name>", in English and French.

## Choices made without the owner (to confirm)

- The facilitator is chosen by a toggle of an owner; one per board, the latest owner who turns it on takes over. Starting to lead takes the participants to the leader's current page.
- The presenter leads its presentation whether or not it leads the pages; presenting does not take the lead. The presentation ends when the presenter leaves.
- Only the page is followed, not the camera.
- **Following widens the link itself**: the page led to is added to the guest link (and the reader link) when one of its participants is connected, so every later visitor of that link sees it too. Nothing is ever unshared by following.
- **A lent slide page is lent whole** to a follower for the time of the presentation (hidden by the presentation cover and the page list, but readable in the developer tools); cutting it to the frame was rejected for frugality.
- A follower cannot leave the presentation; a `goto` during a presentation is ignored.
- A guest or a reader has no Presentation panel at all (archived spec `sharing`), so the delta's disabled Present button with the tooltip "Only an owner can present" is out of reach and was not built; the shortcut is the path the tests check.
- Invalid facilitation messages are dropped silently, like presence messages.

## Consequences

- No schema change and no configuration field; the link pages are the existing records, written by one new store function.
- `board-server` still never depends on `board-core`; the page reaches the server only through `src/app/collab/`.
- An old page ignores `goto`, `slide` and the `lead` flag; a new page on an old server shows no follow status.
