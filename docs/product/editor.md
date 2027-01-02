# Editor

Pan and zoom change the view of an infinite canvas. Fit frames the content.
A pointer can select, drag, draw, resize or rotate according to the active tool and handle.
Rectangle and lasso selection, groups and the paint order let users edit overlapping content.
Grid snapping and alignment guides affect the final position. A guide disappears on release.
A tablet offers touch editing. A phone stays view-only even for an authenticated owner.

## History across pages

One completed editing gesture creates one step, including every moved member, changed parent,
connector and affected group. Undo restores the previous state. Redo restores the result,
including identities and the position where a move stopped. A new recorded edit clears redo.
Canceled or ineffective edits leave the stacks alone. Camera motion, switching pages and
opening menus consume no steps. Active text editing has its own undo handling.

Pages share a document history. Undoing a page-specific edit returns to that page and its
remembered view. Creating, duplicating, reordering and deleting pages are edits, as are
changing the background and switching a page tool. Returning to the saved history marker
clears the modified indication when no other unsaved changes remain.

Online, only local steps can be undone. Skip an entire step overtaken by a remote edit,
including a multi-shape step with a single affected shape. Continue on the same key press
until a valid step remains or the stack is empty. Preserve an independently reordered
slide sequence when undoing shapes. A full resynchronization clears history.

For a new command exercise the action, undo, redo, cancellation and an intervening edit.
Check both shortcuts and visible controls. Include another participant when patches are involved.
