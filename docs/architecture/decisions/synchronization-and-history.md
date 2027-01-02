# Synchronization and history

Use author-scoped identities and numbered patches. One room orders validated operations. Apply last writer wins per shape and keep pending local edits safe from older echoes. Undo skips overtaken local steps. A refused patch requires authoritative resynchronization.

## Alternatives and costs

Sending whole documents would multiply traffic. Per-shape changes keep the relay small but concurrent edits to the same shape can supersede each other and fan-out still grows with attendance.

Revisit if measurements exceed room limits or users require merging within a shape.

Source decisions 0102, 0103, 0104, 0105, 0107, 0108, 0109.
