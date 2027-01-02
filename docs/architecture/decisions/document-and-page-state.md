# Document and page state

Keep document properties and shared colors distinct from page backgrounds. The current page occupies the active shape and group slots. Other pages keep parked content. Export can enumerate pages without turning navigation into an edit.

## Alternatives and costs

A fully nested rewrite would touch every single-page operation. Parking reuses the editor but requires careful page identity across saves, history and export.

Revisit if cross-page work can no longer preserve identity or view state.

Source decisions 0040, 0066, 0067, 0068, 0088, 0089.
