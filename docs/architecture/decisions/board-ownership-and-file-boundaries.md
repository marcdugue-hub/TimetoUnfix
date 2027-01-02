# Board ownership and file boundaries

The first spike demonstrated the interaction model with tldraw. Its domain-bound licensing conflicted with redistribution. The second validated a project-owned Rust engine compiled to WASM. Keep data, editing and ZIP decoding in separate crates. A document counter gives stable identities across replay and redo.

## Alternatives and costs

A third-party canvas would reduce maintenance. Owning the engine preserves licensing freedom and deterministic native tests but makes hit testing, history and compatibility project responsibilities.

Revisit if new shape data cannot round-trip or native and browser replay diverge.

Source decisions 0002, 0008, 0010, 0011, 0012.
