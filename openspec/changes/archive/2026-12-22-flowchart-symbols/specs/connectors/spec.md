# Spec Delta

## MODIFIED Requirements

### Requirement: The connector is a free element of the table

The system SHALL know one kind of connector, `connector`, a row of the table of definitions (see `shape-definitions`) read through its data and never through its key. A connector is a line between two ends (see "Each end of a connector is free or attached at an anchor"). It is not an unFIX symbol: the visual norm draws no arrows and no connectors, relations being given by position and overlap (V9, `unfix/02-lire-le-schema.md`); connectors are a free annotation layer outside the norm, chosen by the owner of the product, and the system SHALL show no warning about them. The connector SHALL be a **free element** of `stacking-order` (rank 100), drawn in front of every unFIX element and reordered with the commands of that capability (see "A connector takes its place in the free stack by its line" in `stacking-order`). It SHALL never be contained: it takes no parent, whatever lies under it, and a container that moves never carries it; it SHALL contain nothing and take no part in the footprint of a Base. It SHALL cast no shadow (see `shape-shadows`), SHALL NOT be turned (see `rotation`), SHALL have no resize handle, and SHALL be listed in no legend (see `legend`). It SHALL carry at most one text, its **label**, drawn on its line (see "The label of a connector sits on its line"): the text part of its row SHALL give it a fixed font size of 14 document units with the line height 1.3, the centred alignment for the paragraphs typed in it, the default text color `#000000`, the placement on the line with a maximum width of 200 document units (see "The label of a connector wraps at 200 units"), the short formatting toolbar of `rich-text`, and no vertical alignment; the label SHALL cast no shadow. The palette SHALL show no tile for it: a connector comes from a document, a file or the clipboard, or is drawn from the connection handles of a selected element (see "Dragging a connection handle draws a connector"). Its box SHALL be the bounding box of its route, kept by the system and never set by hand; the field of its label is not part of its box. Each definition SHALL say whether a connector may be attached to the shapes of its kind (**connectable**): the four Base types, the four Turf types and the old Turf kind, the seven Crews, the ten Forums, the free shapes of `shapes`, the image, the Post-it, the free text and the card SHALL be connectable, and the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector itself SHALL NOT be.

#### Scenario: The table holds the connector
- **WHEN** the board is opened
- **THEN** the definitions hold the kind `connector`, not shown in the palette, with the rank 100 of the free stack, which cannot be contained, contains nothing, is hit on its line, casts no shadow, cannot be turned, has no resize part, carries a text placed on its line at the fixed font size 14 with the line height 1.3, centred, `#000000`, wrapped at 200, with the short toolbar and no vertical alignment, and states no heading of the legend

#### Scenario: The connectable kinds are marked in the table
- **WHEN** the board is opened
- **THEN** the definitions of the Bases, the Turf types and the old Turf kind, the Crews, the Forums, the free shapes, the image, the Post-it, the free text and the card say that they are connectable, and those of the avatars, the stars, the lifecycle badge, the teaming options, the legend and the connector say that they are not

#### Scenario: A connector is never contained
- **WHEN** a page holds a Base and a connector with two free ends whose whole route lies inside the Base, and the user drags the Base 100 pixels to the right
- **THEN** the connector has no parent and its ends and route have not moved

#### Scenario: The palette offers no connector
- **WHEN** the board is opened
- **THEN** the palette holds no tile for the connector
