# Containment and resizing

Use a gesture snapshot when scaling members. Recompute the footprint after scaling. Stop the moving selection together at contact. Preserve identity on Base type changes. Make placement and scaling respect the document switches.

## Alternatives and costs

Testing outlines alone misses protruding members. Snapshot-based calculations cost more but avoid accumulated drift and preserve a reversible edit.

Revisit if a new geometry changes contact semantics or large diagrams exceed measured budgets.

Source decisions 0022, 0023, 0024, 0033, 0046.
