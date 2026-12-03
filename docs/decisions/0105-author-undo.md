# 0105 - Author undo: undo and redo touch only the author's own steps

**Status**: Accepted (owner's decisions of issue #235, 2026-12-02; change `author-undo`). Builds on 0104 (shape patches).

## Context

Since 0104 the history records only local steps and an undo gives a patch read from the document as it is now, but an undo still wrote back the `before` state of its step, overwriting what another participant changed since. A defect found during `shape-patches` added to it: after a remote patch changed the order of the slides, the editor kept the old order as the committed one, so the next own step recorded a stale `before` and its undo put back an order nobody held any more.

## Decision

- **Skip rule**: an own step another participant changed since it was recorded, undone or redone is skipped by the next undo (or redo) that reaches it: dropped from its stack (it goes to neither stack), nothing applied, no patch. The same press goes on with the next step of the stack, so a press never does nothing while a valid step remains. One undo is one operation set sent to the others. Redo follows the same rule.
- **Marked by keys, when the remote change is applied** (`History::overtake`, `Editor::remote_op`), never by comparing states (derived data the receiver settles itself would make untouched steps look changed). A remote operation names: a shape and its page (`put`, `delete`, `order`), a group and its page, a deleted page, a page's name, place or background; and a document-level part (slides, document colours, text sizes, other settings, properties) only when it changes its value. A remote `pageCreate` names nothing (page ids are unique per author, 0103).
- **Partial cases**: a step over several shapes is skipped whole when any of them changed; a step of shapes of a page another participant deleted is skipped; the creation or the deletion of a page is skipped when another participant changed that page (name, place, background, deletion) or anything on it; a rename, a move or a background of a page is skipped when the same property changed or the page was deleted; a document-level step (a reorder of the slides alone, the document colours, the text sizes, the settings of a command) is skipped when that same part changed.
- **Slide order exception**: in a step that also changes shapes (a frame created, deleted, pasted, a page duplicated), a remote change of the order of the slides only drops the step's `Op::Slides`: the undo or redo takes back the shapes and the reconciliation removes or appends the frames in the order the document holds.
- **Stale committed order fixed**: at the end of a remote patch, the reconciled order of the slides becomes the committed one, so the next own step records it as its `before`.
- **Saved revision**: dropping a step makes the saved depth unreachable (the dropped step's effect stays in the document).
- **Local mode unchanged**: with no remote patch nothing is ever marked or skipped.
- **Remote operations held aside during a gesture** (0104) mark when they are applied at its end; those dropped because the own step wrote the shape mark nothing.
- **`Input::RemoteShapes`** (the spike's live preview) marks nothing: it carries records the sender's settle changed; `sync-server` moves the client to patches and the skip then applies online.
- No feedback is shown to the user when a step is skipped.
