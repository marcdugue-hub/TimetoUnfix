# Architecture

Start from the user action. For a numbered reference see the [decision index](decision-index.md).
For commands and the detailed route ownership table see the [engineering guide](../development/guide.md).

## Edit a shape

The desktop and workshop pages send input through BoardGateway. The WASM binding calls
the deterministic Rust editor, which uses the definitions in board-model and returns
changes to the scene. The view owns rendering and measurement. Native tests can replay
the same input without a browser. Use [board ownership](decisions/board-ownership-and-file-boundaries.md),
[containment](decisions/containment-and-resizing.md) and [selection](decisions/selection-and-edit-commands.md)
when a gesture touches several elements.

## Open a file

A host supplies bytes. The binding and command line share board-io. The codec validates
the archive and its assets separately from editor state. The Electron main process
keeps the path behind an opaque handle. See [desktop file ownership](decisions/desktop-file-ownership.md)
and [page state](decisions/document-and-page-state.md).

## Edit together

The client sends a patch through the collaboration layer. The server checks authorization,
validates operations and orders them in the room. It shares the model and codec with the
editor but never runs its gesture logic. Transient presence is separate from document
changes. See [identity](decisions/identity-and-privacy.md), [synchronization](decisions/synchronization-and-history.md)
and [presence](decisions/presence-and-facilitation.md).

## Check a boundary

| Change | First check | Complement |
|---|---|---|
| Rust dependency | [Crate rules](../../crates/board-core/tests/layering.rs) | Workspace tests and WASM build |
| Browser or Electron import | [Page rules](../../apps/editor/src/layering.test.ts) | Typecheck and desktop smoke |
| Command or file | [Compatibility examples](../../crates/board-file/tests/fixtures/) | CLI, native and browser replay |
| Server visibility | [Server tests](../../crates/board-server/tests/) | Multiple browser contexts with disjoint permissions |
| Shipped resources | [Build configuration](../../electron-builder.yml) | Inspect packaged application and server image |
