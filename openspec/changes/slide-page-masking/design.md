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

- The frame is the shape of the page whose id is the presented frame. Its box is `(x, y, w, h)` turned by its angle when it has one (the turned box below). When the page no longer holds the frame (deleted during the presentation), the mask holds no shape.
- The box of a shape is `(x, y, w, h)`; for a shape with an `angle`, the axis-aligned box of its four corners turned about `(x, y)` (the model's convention, `Shape` doc comment): four sines and cosines, no layout. A connector is a shape like the others: its stored box (kept by the core as the bounds of its route).
- A shape is sent unless its box lies entirely outside the frame's box: outside when `s.x + s.w <= f.x`, or `s.x >= f.x + f.w`, or `s.y + s.h <= f.y`, or `s.y >= f.y + f.h`. A shape that only touches the edge is outside; a line of zero height inside the frame is inside. The frame itself is always sent.
- A sent shape is sent as stored except: an end of a connector attached to a shape that is not sent loses its `shape` and `anchor` (a free end at its stored point, drawn there by the page); a `parent` that names a shape not sent is removed. So no id of a hidden shape reaches the follower.
- Groups: the groups of which a sent shape is a member, and their ancestors (`parent` chain). A group of hidden shapes only is not sent.
- The page keeps its id and background; its name is the empty string. The order of the shapes is their order on the page.
- `view_document` applies the mask to the lent page only: `view_document(doc, shared, lent: Option<(&str /*page*/, &str /*frame*/)>)`. The sequence (`presentation`) and the assets are filtered after the mask, as today, so an image that is not sent names no asset in the welcome, and a frame of the sequence that is not sent is not in it (the follower's number "n / total" comes from the server's `slide` message, unchanged).

Alternative rejected: masking on the page (the browser drops what it should not show). The data would still reach the browser, which is the problem.
Alternative rejected: a geometric clip of each shape (cutting texts, connectors): needs text layout on the server, against the frugality rule, and the owner asked for whole shapes.

### D2. A lent page is followed by difference, not by filtering (`view.rs`, `room.rs`)

Filtering the operations of a patch one by one cannot follow the mask: a frame moved makes shapes enter the slide that the patch does not name, and a `Put` of a shape that leaves the slide must become a `delete`. So `Participant` gains `masked: Option<Page>`, the masked page last sent to it (set by its welcome, `None` when no page is lent).

`Room::broadcast`, for a participant with a lent page: the operations of the patch on every page but the lent page go through `view_patch` as today; the operations on the lent page (`Put`, `Delete`, `Order`, `Group`, `Ungroup`, `PageRename`, `PageBackground`) are replaced by `diff(old_masked, new_masked)` where `new_masked = mask(page after the patch, frame)`:

- `delete` of each shape of the old mask not in the new one;
- `put` of each shape of the new mask absent from the old one, at its index among the new mask's shapes, or present but different;
- `order` of each kept shape whose index among the new mask's shapes changed (indices count the sent shapes only, D1);
- `group` of each new or changed group, `ungroup` of each group gone;
- `pageBackground` when the background changed; never a `pageRename` (the masked name stays empty).

Then `masked = new_masked`. The patch keeps its number, even empty (as `guest-links` D4). A `PageDelete` of the lent page passes as today (the page is gone; `close_unshared` and the end of the presentation already handle it). When the patch does not touch the lent page and does not move the frame (the frame is on that page, so any change of it touches the page), no diff is computed.

Applied on the follower in order, the diff turns its copy of the masked page into the new mask exactly (the follower cannot write on a lent page, so its copy is the last mask sent). Cost: one mask and one comparison of two small pages per follower of a lent page, per patch on that page.

Alternative rejected: a new welcome after each patch on the lent page. Simpler, but the whole document per follower per edit, and a welcome resets the follower's camera and pending state.

### D3. A change of slide renews the welcome (`facilitation.rs`)

`lend` compares the lent page and the presented frame: a participant whose lent page stays the same while the frame changes is counted as changed, so `send_slide` sends it a new welcome masked to the new frame before the message `slide`. A participant who shares the slide page is not concerned (no lent page, no mask).

### D4. The list of participants (`presence.rs`)

`peers_for(room, seer)`: when the entry's page is the seer's lent page, `held` keeps only the ids of the seer's `masked` page. Owners and participants who share the page see every hold as before.

### D5. Where the mask applies

Only to a participant whose `view()` holds the page through `slide` and not through its link (a lent page). An owner (`view()` is `None`), a participant of a link that shares the page, and every participant outside a presentation receive what they receive today. `Room::refuse` resends a welcome, which is masked through `Room::welcome`, so an error answer leaks nothing either.

### D6. Images: never named, so never fetched (reading of the brief)

The brief asks that the assets of shapes not sent are not served to that follower. An image is served by `GET /media/{id}` where `id` is the SHA-256 of its bytes, to anyone who names it, for every board; the page loads it by address. The follower never receives the id of a hidden image (D1, D2: neither in the welcome's assets nor in a sent shape), so it cannot ask for it: the id is a capability address that cannot be guessed without the image's bytes. Adding an authorization to `/media/{id}` (a token per participant and per image, checked against its masked view) would change how every participant of every board loads images and breaks the immutable public cache; it is out of this brief's scope and noted in Open Questions.

### D7. Layering and shells

All in `crates/board-server` (`view.rs`, `room.rs`, `facilitation.rs`, `presence.rs`); `board-server` keeps using `board-model` only, no new crate or dependency, no configuration field (no limit is added: the work is bounded by the existing caps on shapes per document and on messages per second). No HostAdapter part: the desktop app has no online presentation, and the page is unchanged.

## Risks / Trade-offs

- [A shape across the frame's edge is sent whole, its text included, though only part of it shows] → the owner's rule; the presenter controls the frame.
- [A shape whose box reaches the frame but whose drawing does not (a large empty-box shape, a diagonal connector passing beside a corner) is sent] → boxes only by the frugality rule; the error is always on the side of sending a little more, never of hiding a part of the slide.
- [The pointer positions of other participants on the lent page still reach the follower, also outside the frame] → a position holds no content; the presentation cover hides them. A later change can drop them if the owner asks.
- [The follower's page must accept a page with an empty name] → covered by the e2e scenario (the slide is drawn); the page list never shows a lent page.
- [The diff disagrees with the follower's copy (a message lost)] → a lost message already closes the connection (full queue), and the reconnection gets a fresh masked welcome.

## Migration Plan

None: a server change only, nothing stored changes. Rollback is the previous server binary.

## Open Questions

- Should `GET /media/{id}` check that the requester may see the image (a per-participant token)? Not needed for this brief under the reading of D6; a separate change if the owner wants images to stop being capability addresses.
