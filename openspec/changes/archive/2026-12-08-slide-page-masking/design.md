# Design

## Context

See proposal.md for the motivation. State of `main` (change `facilitation`, design D2 and D8):

- `Participant::slide` holds the page lent to a follower; `Participant::view()` is the link's pages plus that page, and every path that sends the document goes through it: `Room::welcome` (`view::view_document`), `Room::broadcast` (`view::view_patch`), `Room::refuse` (a welcome), `presence::peers_for` and `presence::cursor` (`Participant::sees`).
- `view_document` keeps the seen pages and filters the sequence and the assets (`store::named_assets` on the view); `view_patch` keeps or drops each operation by its page, and gets the document after the patch only.
- `facilitation::lend` sets `slide` and returns the ids whose view changed; `send_slide` sends them a new welcome then the message `slide`. A change of slide on the same page changes no `slide`, so no welcome is sent today.
- `Put` replaces a shape in place when the page holds it and inserts it at `index` otherwise; `Order` moves a shape to `index` of the page; `Group` carries only an id and a parent; a shape names its group (`group`), its container (`parent`) and, for a connector, the shapes its ends are attached to (`connector.from.shape`, `connector.to.shape`). The core keeps the box of a connector and the point of an attached end current; the page draws an end attached to a shape it does not hold at its point (`editor_connectors.rs::end_geom`).
- `GET /media/{id}` serves any stored image by its id, the SHA-256 of its bytes, to anyone who names it (change `online-images`): the id is the address.

No unFIX semantics are involved (frames, shapes and boxes only), so the `unfix-model` skill is not needed for this change.

## Goals / Non-Goals

**Goals:**

- A follower of a lent slide page receives, in every message (welcome, numbered patch, list of participants, error answer), nothing of the page but the shapes that reach the presented frame, and never the page's name.
- Cheap on the server: boxes and set comparisons only, done for the followers of a lent page only, during a presentation only.

**Non-Goals:**

- No change to what an owner, a participant who shares the page, or anyone outside a presentation receives.
- No clipping of a shape's own data (a shape across the edge is sent whole, text included).
- No authorization on `GET /media/{id}` (see D6).
- No masking of the pointer positions relayed on the lent page (a position, no content; see Risks).
- No change to the page (`src/`), the desktop app or the protocol.

## Decisions

### D1. The mask rule (pure function, `view.rs`)

`mask(page, frame) -> Page` from the stored, folded page:

- The frame is the shape of the page whose id is the presented frame; its box is computed like any shape's (below). When the page no longer holds the frame (deleted during the presentation), the mask holds no shape.
- The box of a shape is `(x, y, w, h)`. For a shape with an `angle` whose kind is `rotatable` in the table of definitions (`board_model::definitions`, a row read by the server, never a key compared), it is the axis-aligned box of its four corners turned about `(x, y)` (the model's convention, `Shape` doc comment): four sines and cosines, no layout. An angle on a kind that is not rotatable is never drawn (`Shape::angle` doc comment), so it is ignored and the upright box is used (the frame is such a kind). A connector is a shape like the others: its stored box (kept by the core as the bounds of its route).
- A shape is sent unless its box lies entirely outside the frame's box: outside when `s.x + s.w <= f.x`, or `s.x >= f.x + f.w`, or `s.y + s.h <= f.y`, or `s.y >= f.y + f.h`. A shape that only touches the edge is outside; a line of zero height inside the frame is inside. The frame itself is always sent.
- A sent shape is sent as stored except: an end of a connector attached to a shape that is not sent loses its `shape` and `anchor` (a free end at its stored point, drawn there by the page); a `parent` that names a shape not sent is removed. So no id of a hidden shape reaches the follower.
- Groups: the groups of which a sent shape is a member, and their ancestors (`parent` chain). A group of hidden shapes only is not sent.
- The page keeps its id and background; its name is the empty string. The order of the shapes is their order on the page.
- The fields of a sent shape that name another shape are exactly `parent`, `group` (a group, kept by the rule above) and `connector.from.shape` / `connector.to.shape` (with their `anchor`); the inline unit tests of `mask` pin each of them, so that a field added later to `Shape` that names a shape is noticed by review of this function.
- `view_document` applies the mask to the lent page only: `view_document(doc, shared, lent: Option<(&str /*page*/, &str /*frame*/)>)`. The sequence (`presentation`) and the assets are filtered after the mask (from the shapes of the view's pages once masked, not from the whole lent page), so an image that is not sent names no asset in the welcome, and a frame of the sequence that is not sent is not in it (the follower's number "n / total" comes from the server's `slide` message, unchanged).

Alternative rejected: masking on the page (the browser drops what it should not show). The data would still reach the browser, which is the problem.
Alternative rejected: a geometric clip of each shape (cutting texts, connectors): needs text layout on the server, against the frugality rule, and the owner asked for whole shapes.

### D2. A lent page is followed by difference, not by filtering (`view.rs`, `room.rs`)

Filtering the operations of a patch one by one cannot follow the mask: a frame moved makes shapes enter the slide that the patch does not name, and a `Put` of a shape that leaves the slide must become a `delete`. So `Participant` gains `masked: Option<Page>`, the masked page last sent to it, `None` when no page is lent. It is set wherever a welcome is sent, from the same mask the welcome holds: the join (`lib.rs::join`), `Room::refuse`, `Room::set_link_pages` and `facilitation::send_slide`. Since `Room::welcome` takes `&self`, the implementation computes the mask once and stores it beside the welcome (one helper used by those four paths), never a second mask that could differ from what was sent.

`Room::broadcast`, for a participant with a lent page: the operations of the patch on every page but the lent page go through `view_patch` as today; the operations on the lent page (`Put`, `Delete`, `Order`, `Group`, `Ungroup`, `PageRename`, `PageBackground`) are replaced by `diff(old_masked, new_masked)` where `new_masked = mask(page after the patch, frame)`:

- `delete` of each shape of the old mask not in the new one;
- `put` of each shape of the new mask absent from the old one, at its index among the new mask's shapes, or present but different;
- `order` of each kept shape whose index among the new mask's shapes changed (indices count the sent shapes only, D1);
- `group` of each new or changed group, `ungroup` of each group gone;
- `pageBackground` when the background changed; never a `pageRename` (the masked name stays empty).

Then `masked = new_masked`. The patch keeps its number, even empty (as `guest-links` D4). A `PageDelete` of the lent page passes as today (the page is gone; `close_unshared` and the end of the presentation already handle it) and sets `masked` to the empty mask of no shape. A `PageCreate` of the lent page (an owner's undo of its deletion, a restored version, `board_model::patch::replacing`) carries the whole page, its name and every shape: it is replaced by a `PageCreate` of `mask(created page, frame)` (empty name, its index counted among the follower's pages as `view_patch` does), and `masked` becomes that mask; a `PageMove` of the lent page passes as today (an index among the follower's pages). When the patch does not touch the lent page and does not move the frame (the frame is on that page, so any change of it touches the page), no diff is computed.

The `Slides` operation (a change of the sequence, the restore of a version) is filtered, for a follower with a lent page, against the shapes of its shared pages and of `new_masked`, not against the whole lent page as `view_patch` does today: so a frame of the sequence on the lent page outside the presented frame is never named to it.

A version restored by an owner (`versions::restore`) reaches the room as one numbered patch through `Room::broadcast`, so it is masked by the same path; so is every undo or redo of an owner, which the server receives as an ordinary patch.

Applied on the follower in order, the diff turns its copy of the masked page into the new mask exactly (the follower cannot write on a lent page, so its copy is the last mask sent). Cost: one mask and one comparison of two small pages per follower of a lent page, per patch on that page.

Alternative rejected: a new welcome after each patch on the lent page. Simpler, but the whole document per follower per edit, and a welcome resets the follower's camera and pending state.

### D3. A change of slide renews the welcome (`facilitation.rs`)

`lend` compares the lent page and the presented frame: a participant whose lent page stays the same while the frame changes is counted as changed, so `send_slide` sends it a new welcome masked to the new frame before the message `slide`. A participant who shares the slide page is not concerned (no lent page, no mask).

### D4. The list of participants (`presence.rs`)

`peers_for(room, seer)`: when the entry's page is the seer's lent page, `held` keeps only the ids of the seer's `masked` page. Owners and participants who share the page see every hold as before. The lock badges of the page are drawn from this list, so they follow the same filter; a follower holds nothing on a lent page (requirement "The slides of a presentation do not share their pages"), so no hold of its own names a hidden shape.

### D5. Where the mask applies

Only to a participant whose `view()` holds the page through `slide` and not through its link (a lent page). An owner (`view()` is `None`), a participant of a link that shares the page, and every participant outside a presentation receive what they receive today. `Room::refuse` resends a welcome, which is masked through `Room::welcome`, so an error answer leaks nothing either.

### D6. Images: never named, so never fetched (reading of the brief; accepted risk)

The brief asks that the assets of shapes not sent are not served to that follower. An image is served by `GET /media/{id}` where `id` is the SHA-256 of its bytes, to anyone who names it, for every board; the page loads it by address. The follower never receives the id of a hidden image (D1, D2: neither in the welcome's assets nor in a sent shape), so it cannot ask for it: the id is a capability address that cannot be guessed without the image's bytes. Adding an authorization to `/media/{id}` (a token per participant and per image, checked against its masked view) would change how every participant of every board loads images and breaks the immutable public cache; it is out of this brief's scope. Keyless reads of pictures by their hash were accepted by the owner on 2026-12-03 (change `online-images`); this change records it as an accepted risk (Risks below) and does not widen its scope.

### D7. Layering and shells

All in `crates/board-server` (`view.rs`, `room.rs`, `facilitation.rs`, `presence.rs`); `board-server` keeps using `board-model` (and `board-file`) only, never `board-core` (`layering.rs`): the box and turned-box arithmetic is written in `view.rs` from the model's fields and the `rotatable` flag of `board_model::definitions`, not borrowed from the editor's geometry. The page reaches the server only through `src/app/collab/`, unchanged; no new crate or dependency, no configuration field (no limit is added: the work is bounded by the existing caps on shapes per document and on messages per second). No HostAdapter part: the desktop app has no online presentation, and the page is unchanged.

## Risks / Trade-offs

- [A shape across the frame's edge is sent whole, its text included, though only part of it shows] → the owner's rule; the presenter controls the frame.
- [A shape whose box reaches the frame but whose drawing does not (a large empty-box shape, a diagonal connector passing beside a corner) is sent] → boxes only by the frugality rule; the error is always on the side of sending a little more, never of hiding a part of the slide.
- [The pointer positions of other participants on the lent page still reach the follower, also outside the frame] → a position holds no content; the presentation cover hides them. A later change can drop them if the owner asks.
- [The follower's page must accept a page with an empty name] → covered by the e2e scenario (the slide is drawn); the page list never shows a lent page.
- [The diff disagrees with the follower's copy (a message lost)] → a lost message already closes the connection (full queue), and the reconnection gets a fresh masked welcome.
- [`GET /media/{id}` serves an image to whoever names its SHA-256, without a key] → accepted by the owner on 2026-12-03 (change `online-images`): the follower is never given the hash of a hidden image, and the hash cannot be guessed without the image's bytes. Recorded here, not changed.
- [A hold on a shape that enters the slide shows in the follower's list only at the next list sent (a selection, a join, a leave)] → no content is late, only a lock badge; the follower cannot write on a lent page anyway. A shape that leaves the slide may stay named in a list the follower already received: an id it was already sent.

## Migration Plan

None: a server change only, nothing stored changes. Rollback is the previous server binary.

## Open Questions

None. (Whether `GET /media/{id}` should ever check the requester is a separate change, if the owner one day wants images to stop being capability addresses; see D6 and Risks.)

## Notes of the apply (server part)

- Online images are named by the `asset` field of their shape only: the document's list of assets is filled by an import, not by an upload. The wire test of "The image of a hidden shape is never named to the follower" therefore checks the shapes and the raw frames, and the inline test `view_document_masks_the_lent_page_and_its_assets` pins the filter of the welcome's list of assets (the case of an imported board).
- The diff builds the follower's order as the operations apply (the kept shapes in their old order, each new shape inserted at its index) and emits an `order` only where that order differs from the new mask, so that applying it yields the new mask exactly.
- The holds of the list of participants are filtered to the shapes of the follower's `masked` page (ids of groups are not kept on a lent page).
