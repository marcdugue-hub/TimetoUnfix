# Design

## Context

See proposal.md (issue #383). The state this change builds on, all from change `page-tool-sets`:

- `paletteGroups(definitions, offered, { reader })` (`src/app/paletteGroups.ts`, pure, Vitest) composes the palette. For a reader it ignores the tool set and returns the Facilitation tools group alone with the commands `legend` and `cards` (`READER_COMMANDS`), the decision of the coordinator of 2026-12-23 (design D4 of that change).
- `Palette.tsx` already draws nothing when `paletteGroups` returns no group (a page whose four families are hidden, a join awaiting its role); `BoardPage.tsx` passes `reader={onlineRole === 'reader'}` and `offered` from the delta of the core, which is empty for a reader (it has no tool column).
- The cards dialog opens only from the Cards button (`toggleCards`); it already closes when the unFIX family stops being offered, which is the state of a reader. The Legend button calls `gateway.showLegend()`; no key, menu or command reaches either for a reader.
- The laser pointer and the Hand tool belong to the zoom cluster, not to a family or to the palette: a reader keeps them as today.
- Server, core, file format, patches: untouched. The decision is a page-side composition rule.

## Goals / Non-Goals

**Goals:**

- A reader's palette is empty, hence not drawn, with no new component: the rule "a palette left with no group is not drawn" already exists.
- Keep what a reader has today (page list, zoom cluster, selection, what it sees on the board).

**Non-Goals:**

- No change for a guest, an owner, a local document or a phone.
- No change to the Legend or Cards behaviour, to the tool sets or to the Tools dialog.
- A reader gains no other way to insert a legend or a card (it never had one).

## Decisions

### D1. A reader gets no group

`paletteGroups` returns `[]` when `options.reader` is true, whatever `offered`; `READER_COMMANDS` is deleted. The `reader` option stays (the role is known to the page, not to the core's delta), so the rule keeps one place. Alternative: send the reader an empty `offered` list and drop the option; rejected because `offered` is empty for a reader only by the core's column, and an explicit rule is safer than a coincidence of two modules. The comments of `Palette.tsx` and `BoardPage.tsx` that describe the reader's two buttons are corrected.

### D2. The spec bookkeeping

OpenSpec refuses a `MODIFIED` requirement that drops a scenario the main spec still has, and it has no rename for a scenario (precedent: design D9 of change `base-hit-shadows`; a delta cannot hold the same requirement in `REMOVED` and `ADDED` either). The scenario "A reader keeps the Legend and Cards buttons" cannot stay, so `icon-toolbar` "A reader is offered no creation tool" is `REMOVED` and re-added under a name that fits the new behaviour, split into three requirements of one behaviour each, so that each stays under 500 characters:

- "A reader is offered no palette": the no-family rule and the palette not drawn; its scenarios are "A reader sees no creation tool" (kept unchanged), the two new "A reader's palette is not drawn" scenarios; "A reader keeps the Legend and Cards buttons" is gone.
- "A reader keeps what it reads and moves with": what a reader still sees and does, and that a guest and an owner are unchanged.
- "The lost connection is not a view-only mode": the sentence of the old requirement, kept.

`pages` ("Each page has a tool set of four families in two columns") and `sharing` ("A guest is offered the Participants column of its page") cite the old name: both are `MODIFIED` with their whole text and the new name as the only edit. `legend` and `unfix-cards` say nothing about a reader using their buttons and are untouched. Tests that carried the old name (`describe` of `e2e/page-tools-online.spec.ts`, the Vitest `describe`, a doc comment in `crates/board-core/tests/page_tools.rs`, comments of `guest-links.spec.ts` and `live-sync.spec.ts`) follow the new name; only the names change, no assertion.

### D3. The tests

- The pure rule is a Vitest test first (no browser).
- The e2e test of the old decision is rewritten to assert absence; the guards (what a reader keeps, what a guest keeps, what a reader sees on the board) pass before the change and must still pass after it.
- The existing tests that only assert no tile and no Import image button for a reader (`online-images`, `live-sync`, `guest-links`) stay as they are: they hold either way.

### D4. Screens

Two online screens, `reader-board` and `reader-board-fr`, each captured in the default look and with the example theme (`deploy/theme/`) by a new `e2e/screens/reader-board.screen.ts` modelled on `page-tools.screen.ts`: the owner (Ada) fills the board with a few shapes, presses Legend and adds one card; a reader joins with the reader link; the picture is the reader's page. In French the owner chooses the language of the document before the reader joins (the reader follows it, as in `page-tools-guest-fr`).

### D5. Shell-dependent parts

None goes through the `HostAdapter`: the palette is page UI, the role comes from the online welcome, and no menu, dialog, preload or `app://` route changes. The desktop app has no reader (a local document), so it is unaffected.

### D6. Undo and redo

The change adds no user gesture and removes two buttons for one role; the Legend and Cards gestures stay undoable for the roles that have them, as today. No undo task.

## Risks / Trade-offs

- [A reader loses the cards dialog, which let it browse the cards of a workshop] → owner decision; the cards placed on the board stay visible, and an owner can place the ones the workshop needs.
- [The Legend button was the only way for a reader to jump to a legend placed far away] → owner decision; zoom to fit and pan stay.
- [The rename of the requirement breaks the test names of the previous change] → only the `describe` titles and comments change (D2); no assertion is touched.
