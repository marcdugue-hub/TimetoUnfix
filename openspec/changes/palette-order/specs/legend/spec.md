# Spec Delta

## MODIFIED Requirements

### Requirement: The Legend button inserts the legend or finds it

The system SHALL add one button named after the legend to the Facilitation tools group of the palette, right after the Text tile (see `icon-toolbar`). It is a command and not a tile: pressing it SHALL arm no tool and the button SHALL never be shown as pressed. It SHALL be an icon button with no visible word, with an accessible name and a tooltip in the language of the interface (see `i18n`), its pictogram taken from the open-license set of `assets/pictos/`, and the test id `palette-legend`. A document SHALL hold at most one legend. When the document holds none, pressing the button SHALL insert the legend so that its center is the center of the visible board, SHALL select it and nothing else, and SHALL be one undo step (see `undo-redo`). When the document already holds a legend, pressing the button SHALL insert nothing: it SHALL select the legend and nothing else and SHALL move the camera so that the center of the legend is the center of the visible board, at the zoom the camera already has, and that SHALL be neither an undo step nor a change of the document. Pressing the button while a shape is open for editing SHALL close the edit as any press on the palette does. The kind of the legend is a row of the table of definitions (see `shape-definitions`), not a tile: the palette keeps its 28 shape tiles.

#### Scenario: The Legend button follows the Text tile
- **WHEN** the board is opened
- **THEN** the Legend button is the item right after the Text tile in the Facilitation tools group, it shows no visible text, and the palette still shows 28 shape tiles

#### Scenario: The button inserts a legend on an empty board
- **WHEN** the user presses the Legend button on an empty board
- **THEN** the document holds exactly one legend, it shows the header and the line "No symbol yet" and no row, it is the only selected shape, and no tool is armed and no tile is pressed

#### Scenario: The legend is inserted at the center of the view
- **WHEN** the user pans and zooms the board and presses the Legend button
- **THEN** the center of the legend is the document point at the center of the visible board, within one hundredth of a document unit, at any zoom level

#### Scenario: A second press selects the existing legend
- **WHEN** the user presses the Legend button, clicks the empty canvas to deselect, pans the board far away and presses the button again
- **THEN** the document still holds exactly one legend, it is the only selected shape, its center is the center of the visible board, the zoom has not changed, and the history holds one step only

#### Scenario: The button is not a pressed tile
- **WHEN** the user presses the Legend button
- **THEN** the button is not pressed and has no pressed state for assistive technology, and the next click on the empty canvas creates nothing
