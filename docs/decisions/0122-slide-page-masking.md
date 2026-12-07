# 0122 - Slide page masking: a follower receives only what the slide shows

**Status**: Proposed (owner's decisions of issue #280, 2026-12-07; change `slide-page-masking`). Builds on 0117 (facilitation: the lent slide page), 0112 (guest and reader links) and 0116 (presence). Replaces the choice "a lent slide page is lent whole" of 0117.

## Context

During a presentation, a follower who does not share the slide's page receives that page lent for the presentation (0117, D2). Its name and the shapes outside the presented frame were readable in the browser's developer tools. The owner asked to mask the lent page: the follower receives only what the slide shows, computed on the server from boxes only (frugality rule).

## Decision

- **D1. The mask** (`board-server/src/view.rs`, `mask`, pure): from the stored, folded page and the presented frame. The box of a shape is `(x, y, w, h)`; for a shape with an `angle` whose kind is `rotatable` in `board_model::definitions`, the axis-aligned box of its four corners turned about `(x, y)`; an angle on a kind that does not rotate is ignored. A shape is sent unless its box lies entirely outside the frame's box (touching the edge is outside; a line of zero height inside is inside); the frame is always sent; when the page no longer holds the frame, no shape is sent. A shape across the edge is sent whole, as stored. In a sent shape, a `parent` naming a shape not sent is removed and a connector end attached to a shape not sent loses `shape` and `anchor` (a free end at its stored point). The groups sent are those of the sent shapes and their ancestors. The page keeps its id and background; its name is empty. The sequence and the assets of the welcome are filtered after the mask.
- **D2. Patches by difference** (`view.rs`, `room.rs`): each participant keeps `masked`, the masked lent page last sent, set by every welcome (`Room::welcome` computes it once and keeps it: join, refusal, change of a link's pages, change of slide). For a follower of a lent page, the operations of a numbered patch on that page (`put`, `delete`, `order`, `group`, `ungroup`, `pageRename`, `pageBackground`) are replaced by `diff(masked, mask(page after))`: a `delete` of each shape gone, a `put` of each shape new (at its index among the sent shapes) or changed, an `order` where the follower's order differs (indices count the sent shapes only), `group` and `ungroup`, `pageBackground` when it changed, never a `pageRename`. The patch keeps its number, even empty. A `pageCreate` of the lent page (an undo of its deletion, a restored version) is sent masked and becomes `masked`; a `pageDelete` leaves an empty mask. A `slides` operation names only the frames of the follower's shared pages and of the new mask.
- **D3. A change of slide on the same page** counts the follower as changed: it gets a new masked welcome before the `slide` message.
- **D4. The list of participants**: on the seer's lent page, `held` names only the shapes of its `masked` page.
- **D5. Where it applies**: only to a participant whose link does not share the page (`Participant::lent`); an owner, a participant who shares the page, and everyone outside a presentation receive what they received before.
- **D6. Images: never named, so never fetched (accepted risk)**: a follower never receives the id of an image it is not sent (neither in a shape nor in the welcome's assets), and `GET /media/{id}` is unchanged: it serves an image to whoever names its SHA-256 without a key, as accepted by the owner on 2026-12-03 (change `online-images`). The hash cannot be guessed without the image's bytes.
- **D7. Layering**: all in `board-server` (`view.rs`, `room.rs`, `facilitation.rs`, `presence.rs`), which still depends on `board-model` and `board-file` only, never `board-core`; no new crate, dependency or configuration field; the page and the desktop app are unchanged.

## Consequences

- The pointer positions of other participants on the lent page still reach the follower, outside the frame too (a position, no content).
- A shape whose box reaches the frame but whose drawing does not is sent: the error is always on the side of sending a little more.
- Cost: one mask and one comparison of two small pages per follower of a lent page, per patch that touches that page, during a presentation only.
