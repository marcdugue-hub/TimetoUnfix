# Text and fitting

Store formatted text as a compact string interpreted by the core. TipTap edits it in an overlay. Supply measurements from the view. Preserve layout mode, marks, alignment and document text sizes through files and paste.

## Alternatives and costs

Persisting editor-specific rich text would couple the format to a UI library. The shared representation needs explicit escaping, conversion and font-sensitive fitting tests.

Revisit if new marks cannot round-trip or layout becomes inconsistent between editing and export.

Source decisions 0013, 0034, 0037, 0065, 0078, 0079, 0091, 0092.
