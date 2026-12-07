# Proposal

## Why

During an online presentation, a follower who does not share the page of the current slide receives that page whole, lent for the presentation (change `facilitation`, design D8): its name and every shape outside the presented frame reach the follower's browser and can be read in the developer tools. The owner asks that a follower receive only what the slide shows (issue #280, decisions of 2026-12-07).

## What Changes

- A slide page lent to a follower is masked by the server: it reaches the follower with an empty name and only the shapes whose box reaches the presented frame; a shape that crosses the frame edge is sent whole, a shape entirely outside is never sent.
- The cut is computed on the server from the stored document with bounding boxes only (the turned box of a turned shape whose kind rotates, the stored box of a connector); no text layout, no rendering (frugality rule).
- The exact rule covers connectors (judged by their own box; an end attached to a shape that is not sent reaches the follower as a free end at its point), groups (sent only when one of their members is sent, with their parents), images (the asset of an image that is not sent is never named to the follower) and the order of the shapes (counted among the sent shapes).
- The patches on a lent page reach the follower as the changes of its masked page: a shape that enters the slide is put, one that leaves it is deleted, a hidden shape's edits and a rename of the page reach no follower; moving or resizing the presented frame, or going to another slide on the same page, cuts the page again. A page created again (an owner's undo of its deletion, a restored version) is masked the same way, and a change of the sequence never names a hidden frame.
- The list of participants never names, to a follower, a hidden shape another participant holds on the lent page.
- Images stay served by `GET /media/{id}` without a key (accepted by the owner on 2026-12-03, change `online-images`): a follower is never given the hash of a hidden image. Recorded as an accepted risk, not changed.
- No change for owners, for a participant who shares the slide page, nor outside a presentation. Guests still have no Present button; following still widens the link durably (owner's confirmations).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `facilitation`: a new requirement, "A lent slide page holds only what the slide shows", states what the server sends a follower of a slide page it is lent (the welcome, the patches including undo echoes and restored versions, the sequence, the list of participants).

## Impact

- `crates/board-server`: `view.rs` (the masked view of a lent page and the patch rewritten against it), `facilitation.rs` (a change of slide on the same page renews the follower's welcome), `room.rs` (the participant keeps the masked page it was last sent, set wherever a welcome is sent), `presence.rs` (the holds filtered on a lent page). No new crate, no new dependency, no configuration field, no protocol message.
- Tests: `crates/board-server/tests/facilitation.rs` (server side, what each follower receives) and `e2e/facilitation.spec.ts` (the slide still drawn, the frames received hold no hidden text or name).
- The page (`src/`) and the desktop app are unchanged: the follower's board already draws a slide from the shapes it holds. No HostAdapter part.
