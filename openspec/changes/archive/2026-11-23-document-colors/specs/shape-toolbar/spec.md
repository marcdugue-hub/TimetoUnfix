## ADDED Requirements

### Requirement: Every color picker of the shared palette shows the document colors

The system SHALL show, in every color picker built on the color sub-menu of "The color sub-menu shows the current color and opens the fifteen swatches" — the disc color of a Crew, a Forum, a Turf and a Base (see `base-toolbar`), the text color of every toolbar that holds one (see `text-style`), the stroke color and the fill color of a free shape (see `shapes`) and the line color of a connector (see `connectors`) — a **Document colors** row after its existing rows: after the fifteen swatches, and after the twelve light tones in the picker that asks for a fill. The row SHALL hold one swatch per **filled** slot of the document colors of the document (see `document-properties`), in slot order, an empty slot showing nothing and leaving no gap; it SHALL be separated from the rows above by the same thin line as the light block, laid in the same five columns, and SHALL be a group with the accessible name "Document colors" in English and "Couleurs du document" in French (see `i18n`), with no visible word. The row SHALL NOT be shown, its line included, when no slot is filled. Each swatch SHALL show the hex of its slot, SHALL carry `data-testid="doc-color-<n>"` where `<n>` is the number of its slot, 1 to 6, and SHALL have as its accessible name and its tooltip the name of its slot, or its hex when the slot has no name. The six colors of a Post-it (`post-it-color-palette`, see `post-it`) and the fill swatches of a Base (`base-fill-palette`, see `base-toolbar`) SHALL NOT show the row. The fifteen swatches, the light tones, the Automatic swatch, their order and their names SHALL NOT change. The swatches of the row SHALL follow the keyboard and closing rules of "Every sub-menu of a toolbar opens in a secondary palette", Tab and the arrow keys reaching them after the swatches above. The row SHALL follow the document colors at once: a slot filled, changed or emptied by Apply, or by an undo or a redo, SHALL show in the next opening of a picker.

#### Scenario: A new document shows no Document colors row
- **WHEN** the board is opened on a new document, a Crew bar is selected and the user opens the icon color palette, then the text color palette
- **THEN** neither palette holds a group named "Document colors" nor a button whose test id starts with `doc-color-`

#### Scenario: Two filled slots show two swatches in slot order
- **WHEN** the user fills slot 4 with `#c0392b` and no name and slot 1 with `#0a7f5c` named "Brand" in the Properties dialog, presses Apply, selects a Crew bar and opens the icon color palette
- **THEN** after the fifteen swatches the palette holds a group named "Document colors" with exactly two swatches, `doc-color-1` showing `#0a7f5c` then `doc-color-4` showing `#c0392b`, named and described "Brand" and "#c0392b"

#### Scenario: The row is in every picker of the shared palette
- **WHEN** slot 1 is filled, and the user opens in turn the icon color palette of a Turf, the text color palette of a Post-it, the stroke and the fill palettes of a rectangle, and the line color palette of a connector
- **THEN** each palette holds the swatch `doc-color-1`, after the fifteen swatches, and after the twelve light tones in the fill palette

#### Scenario: The Post-it colors and the Base fills show no document colors
- **WHEN** slot 1 is filled, and the user opens the color palette of a selected Post-it, then the fill palette of a selected Base
- **THEN** neither the `post-it-color-palette` nor the `base-fill-palette` holds a button whose test id starts with `doc-color-`

#### Scenario: A document color swatch is chosen with the keyboard
- **WHEN** slot 1 is filled, a Crew bar is selected, the icon color palette is open, and the user presses Tab until `doc-color-1` has the focus, then presses Enter
- **THEN** the disc is drawn in the color of slot 1, the palette is closed and the Crew bar is still selected

### Requirement: A document color picked for an element follows its slot

The system SHALL record, when the user presses a swatch of the Document colors row of a picker, the hex of the slot in the field the picker sets, as a swatch of the palette does, **and a reference to the slot** for that field. A field keeps the hex exactly as the slot holds it, even when it equals the default of the field (Black for a stroke, White for a fill or a disc): a referenced field is never removed. The hex SHALL stay the color the element is drawn with, on the board and in the exports, so that an element is drawn the same with or without its reference. While an element references a slot, the change of the hex of that slot SHALL change the hex of the field, and emptying that slot SHALL drop the reference and keep the hex (see "Applying the document colors is one undo step that recolors the elements" in `document-properties`). Choosing any other value for the same field — a swatch of the palette, a light tone, Automatic, White or Black as a default, a color of a Post-it, a fill of a Base — SHALL remove the reference of that field. The references of the other fields of the element SHALL NOT change. A swatch of the row SHALL be pressed when every element the picker sets references its slot for that field, and SHALL NOT be pressed when the field merely holds the same hex without the reference; while a field references a slot, no swatch of the palette, Automatic included, SHALL be pressed for it. Choosing the swatch of the slot the field already references SHALL change nothing and SHALL add no undo step; choosing it for a field that holds the same hex without the reference SHALL add the reference, as one undo step. Every choice of a document color SHALL be one undo step (see `undo-redo`). For the disc of a Crew, a Forum, a Turf and a Base, choosing a document color SHALL set the disc color and its reference under these rules.

#### Scenario: Choosing a document color colors the disc
- **WHEN** slot 2 holds `#336699`, a Turf is selected and the user presses `doc-color-2` in the icon color palette
- **THEN** the disc is drawn `#336699`, the document holds the disc color `#336699` and a reference to slot 2 for it, and `doc-color-2` is the only swatch pressed when the palette is opened again

#### Scenario: Choosing a document color for the disc is one undo step
- **WHEN** slot 2 holds `#336699`, the user gives a Turf the disc color `doc-color-2`, presses undo once and then redo once
- **THEN** the undo gives the white disc back with no reference, and the redo the disc `#336699` with its reference to slot 2

#### Scenario: Picking a palette color drops the reference
- **WHEN** slot 2 holds `#336699`, a Turf's disc references slot 2, the user presses the Violet swatch, and then sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the disc is drawn `#6c3faf` after the Violet choice and stays `#6c3faf` after the Apply, and the Turf holds no reference

#### Scenario: A matching hex without a reference presses no document swatch
- **WHEN** slot 2 holds `#6c3faf` and the user gives a Turf the Violet swatch and opens the icon color palette
- **THEN** the Violet swatch is pressed and `doc-color-2` is not

#### Scenario: Choosing the referenced slot again adds no step
- **WHEN** the user gives a Turf the disc color `doc-color-2`, presses `doc-color-2` again, and presses undo once
- **THEN** the disc is white: the undo reverted the first choice, not a second step

#### Scenario: A document color that equals the default is kept
- **WHEN** slot 1 holds `#ffffff`, the user gives a Crew bar the disc color `doc-color-1`, saves, and a fresh page opens the file
- **THEN** the disc is drawn white, and the Crew bar of the new window still holds the disc color `#ffffff` with its reference to slot 1, `doc-color-1` being the swatch pressed
