## ADDED Requirements

### Requirement: The label of a free shape takes an imposed text size

The system SHALL let the label of a free shape — an oval, a rectangle, a diamond or a triangle — hold an imposed text size (see `text-style`), chosen in the formatting toolbar of its open label (see `rich-text`) or, for several selected shapes, in the composition palette (see `selection-composition`). A label at an imposed size SHALL be drawn at that size and SHALL NOT be fitted to its text box; when it does not fit, it SHALL be drawn beyond its text box and beyond the figure, visible and never clipped, on the board and in the exports, and the shape SHALL keep its size, its stroke, its fill and its corner radius (see "The text is fitted to the text box and never grows the shape" in `text-box`). The size SHALL be copied, pasted, duplicated, saved and opened with the shape (see "A free shape is copied, pasted, duplicated, saved and opened whole").

#### Scenario: A free shape label is drawn at its imposed size
- **WHEN** the user opens the label of a rectangle holding "Go", types 40 in the size field of the toolbar, presses Enter and then Escape
- **THEN** "Go" is drawn at 40 in the rectangle and the rectangle holds the size 40

#### Scenario: A free shape label overflows its figure and is not clipped
- **WHEN** a diamond of 140 by 100 holds a sentence of twelve words and the user gives it the size 30
- **THEN** the label is drawn at 30, the lines that lie outside the diamond are drawn and visible, and the diamond is still 140 by 100
