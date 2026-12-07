# Proposal

## Why

A live workshop on an online board (decision 0101) needs one person to lead and everyone else to follow: when the facilitator moves to another page, the participants should be there with them, and when the facilitator presents, everyone should watch the same slide. Today every participant moves alone, and a presentation runs on one screen only (issue #241, epic #229). The presence change (#240) already gives the list of participants and an ephemeral, validated message channel to build on.

## What Changes

- **Lead the workshop**: any owner present can turn on "Lead the workshop" from the top bar of an online board; there is one facilitator at a time per board (the latest owner who turns it on takes over). The others see "Following <name>". Guests and readers cannot lead.
- **Following the facilitator's page**: while an owner leads, each change of its current page takes every connected participant to that page. The page becomes shared, durably, with the guests and readers connected at that moment: it is added to the pages of the guest link and of the reader link that have a connected participant (the same record the Share dialog sets). Nothing is ever unshared by following.
- **Free movement outside a presentation**: between two moves of the facilitator, a guest switches freely between its shared pages; the names of the pages it does not share never reach it (unchanged view filtering of `guest-links`).
- **Followed presentation**: only an owner starts a presentation online (a guest or a reader has no Presentation button and its shortcut does nothing, the server drops theirs). While it runs, every participant shows the presenter's slide, with its number and the number of slides of the whole sequence, and follows each change of slide; a follower's keys and clicks do not change the slide nor end the presentation. The slide pages a follower does not share are lent to its view for the time of the presentation only: they are never added to a link, a follower cannot write on them, and they leave its view when the presentation ends. The presentation ends for everyone when the presenter ends it or leaves.
- **Validation**: every new message (`lead`, `goto`, `present`) is checked by the server: identity from the connection, owner role, the sender is the facilitator or the presenter, the page or frame is in the document, a rate token of the connection's bucket.
- None of it is an undo step, none of it is stored in the document; the local mode is unchanged.

## Capabilities

### New Capabilities
- `facilitation`: the facilitator of an online board, following its page, the durable sharing of the pages it leads to, the followed presentation, and the server's checks of these messages.

### Modified Capabilities
- `pages`: the page list of a guest or a reader gains the page its facilitator leads to.
- `presentation`: online, only an owner starts the presentation.
- `online-client`: a follower who reconnects comes back to the running presentation.
- `i18n`: the words of the facilitation in both languages.

## Impact

- `crates/board-server`: new module `facilitation.rs` (facilitator, lent slide pages, pure functions unit tested), `protocol.rs` (incoming `lead`, `goto`, `present`; outgoing `goto`, `slide`; a `lead` flag in the `peers` entries), `room.rs` (`Room.leader`, `Room.presenting`, `Participant.slide`; the view of a participant includes its lent slide page, its rights do not), `lib.rs` (dispatch; a facilitator's `goto` adds the page to the links through `store.set_link` and `Room::set_link_pages`; join and leave), no new configuration field.
- Page: `src/app/collab/facilitation.ts` (model, Vitest), `src/app/collab/client.ts` and `protocol.ts`, new folder `src/app/facilitation/` (Lead button, follow status; no network), `src/app/presentation/mode.ts` (a follower mode), `BoardPage.tsx`, `src/i18n/`, `src/layering.test.ts`.
- Tests: `crates/board-server/tests/facilitation.rs`, `e2e/facilitation.spec.ts`, Vitest files.
- No `HostAdapter` change, no document format change; the desktop app is unaffected. Decision record 0117 written during apply.
