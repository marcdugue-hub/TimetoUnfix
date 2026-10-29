# 0051 — The legend

- **Date**: 2026-10-29
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `legend` (issue #85), after `teaming-options`
- **Builds on** 0028 (the role and the properties of a definition, never the key), 0048 and 0050
  (the badge and the stamps the legend lists), `document-language` (the language of the window)

## Context

The editor draws many symbols (four Base types, Turf types, seven Crews, ten Forums, stars, stages,
Teaming Options, the Lead marker, the Base marker). A board shared with someone who does not know
unFIX is hard to read, and a key drawn by hand drifts from the diagram. The owner wants a legend
the editor generates from the document, in the language of the document. `unfix/` defines no
legend, so its look, its size and its place are editor choices.

## Decisions

1. **One kind, `legend`**, in the Note family, rank 100 (the Post-it's), the free role of the
   Post-it (not a container, never contained, hit on its surface), hidden from the palette (14
   hidden kinds, 42 in all), no text, no pictogram, no resize, no rotation, no shadow. A button of
   the Notes group inserts it; it is a command and not a tile.
2. **Three properties of a definition, no key test.** `legend_heading` (Base, Turf, Crew, Forum,
   Star, Stage, Team, in the order of the legend), `layout` (width 300, padding 12, header 32, row
   28, cell 24; its presence means the size is automatic) and `unique` (at most one per document).
   A later kind that wants a row is a new row of the table.
3. **The rows are a pure function** (`board-core/src/legend.rs`, `rows(doc)`) of the shapes alone:
   a key and numbers, never a text. Order: the headings, the table inside a heading, the stage
   numbers increasing, then the Lead row (read from `avatar.lead`) and the Base marker row (a Base
   drawn as a marker is listed as a marker only). The old `turf` kind is listed under its own name.
4. **The box is settled, not recorded.** After every call that may change the shapes (`take_delta`)
   and after a seed or an open, the editor writes `w = 300` and `h = 56 + 28 x max(1, rows)` on
   every shape whose definition has a layout, top left corner kept. It is not a history operation:
   undo and redo replay recorded operations and the same call settles the legend. A file written
   with another size opens corrected in memory. Two replays (Rust, `tests/legend.rs`) check the
   size after every step of a session.
5. **One input, `ShowLegend { width, height, t }`.** With no legend it creates one centered on the
   viewport center, selects it and records one `Create`; with one it selects the first in the paint
   order and places the camera on it at the same zoom, recording nothing (the modified flag and the
   redo stack stay as they are). It is logged like `SetCamera`.
6. **Drawn by the same figure code.** The gateway reads `legend_rows()` and hands the scene a
   source; the scene redraws a legend whenever a delta touches the shapes (its signature holds the
   rows and the language). Each miniature is drawn by `figure`, `badgeLayer`, `teamLayer`,
   `avatarLayer` and `markerLayer` in a 24 by 24 cell with the ratio of the kind kept; the names are
   translated in the page, so switching the language relabels the legend with no round trip. A name
   is cut by a clip path and never widens the card.
7. **One legend per document.** A paste, a duplicate and an Alt drag drop a legend while the
   document holds one, silently; the other shapes of the copy are added, a copy left with nothing
   changes nothing (no id issued, no step, selection and clipboard kept). An Alt drag of the legend
   alone moves it as a plain drag does.
8. **The file.** Nothing new: the kind key, the box. No row, no text, no field; the format version
   stays 1. A file with two legends opens and keeps both; the button takes the first.
9. **Interface text** in fr and en: `kind.legend`, `legend.empty`, `legend.baseMarker`,
   `legend.lead`, `legend.stage`; the stage rows reuse `stage.N` and `badge.nameAbove`.

## Consequences

- Tests that count the kinds (41 to 42), the hidden kinds (13 to 14), the non-peers (24 to 25), the
  palette buttons (28 tiles plus the Legend button) and the Notes group (2 to 3 buttons) changed
  with the same intention.
- The empty legend and a legend of one row are both 84 high (56 + 28): "a new row grows the legend
  by 28" holds from the first row on.
- No parity fixture was regenerated; `electron/` and the `HostAdapter` are untouched.
