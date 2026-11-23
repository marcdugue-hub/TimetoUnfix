## ADDED Requirements

### Requirement: The document colors and their references travel in the file

The system SHALL write the document colors (see `document-properties`) in `document.json` as an optional top-level member `documentColors`: a list of the **filled** slots only, in slot order, each an object with `slot`, its number from 1 to 6, `hex`, its color as `#rrggbb` in lower case, and `name`, written only when the slot has a name. A document whose six slots are empty SHALL write no `documentColors`, so that it is written exactly as before this change. The system SHALL write the references of a shape in an optional `colorRefs` member of the shape, an object whose members are named after the fields they belong to — `textColor`, `iconFill`, `stroke` and `fill` — each holding the number of its slot, written only for the fields that hold a reference; a shape with no reference SHALL write no `colorRefs`. The color fields of the shape (`textColor`, `iconFill`, `stroke`, `fill`) SHALL be written as they are today, holding the hex of the slot: they remain the colors a reader draws, so that a reader that ignores the two new members — an older version of the application — reads and draws the same colors. The format version SHALL NOT change, the members being additive and optional. Reading SHALL give the slots and the references back as they were written. Reading SHALL be lenient, with no alert and without refusing the file: a `documentColors` that is not a list SHALL read as six empty slots; an entry whose `slot` is not a whole number from 1 to 6, or whose `hex` is not `#` and six hexadecimal digits, SHALL be dropped; a hex in upper case SHALL read in lower case; an entry that repeats the slot of an earlier entry SHALL be dropped; a `name` that is not a string SHALL read as no name. A `colorRefs` member that is not an object, a member of it with another name, and a member whose value is not a whole number from 1 to 6 SHALL be ignored. Then, once and in memory, every reference whose slot is empty, whose field holds no color, or whose field holds a hex other than the hex of its slot (without regard to case) SHALL be dropped, the field keeping its color; this SHALL add no undo step and SHALL NOT mark the document modified, and the next save writes what was read and cleaned. A disc color `#ffffff` that references a slot SHALL be kept as written, not read as the default white. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: Save and open keep the slots and the references
- **WHEN** the user fills slot 1 with `#0a7f5c` named "Brand" and slot 4 with `#c0392b`, gives a Post-it the text color `doc-color-1` and a rectangle the stroke `doc-color-4`, saves, and a fresh page opens the file
- **THEN** the Properties dialog of the new window shows the two slots with their hex and name, the Post-it and the rectangle are drawn in those colors, and setting slot 1 to `#aa3300` there and pressing Apply draws the Post-it `#aa3300`

#### Scenario: The slots and the references are written in document.json
- **WHEN** the user fills slot 4 with `#c0392b` and slot 1 with `#0a7f5c` named "Brand", gives a Post-it the text color `doc-color-1`, saves, and reads `document.json`
- **THEN** its top level holds `documentColors` with the two entries `{"slot": 1, "hex": "#0a7f5c", "name": "Brand"}` and `{"slot": 4, "hex": "#c0392b"}` in that order, and the Post-it holds `"textColor": "#0a7f5c"` and `"colorRefs": {"textColor": 1}`

#### Scenario: A document with no document color writes no field
- **WHEN** the user draws a rectangle, gives it the Red stroke, saves, and reads `document.json`
- **THEN** the document holds no `documentColors` member and the rectangle holds no `colorRefs` member

#### Scenario: An older file opens with empty slots
- **WHEN** a `.ttufx` file whose `document.json` holds no `documentColors` and no `colorRefs` is opened and the user presses the Properties button of the new window
- **THEN** the six slots are empty, no picker shows a Document colors row, and saving again writes no `documentColors`

#### Scenario: A reader that ignores the new fields draws the same colors
- **WHEN** the codec reads a file written by this version whose Post-it references slot 1 for its text color `#0a7f5c` and whose connector references slot 4 for its stroke `#c0392b`, with the `documentColors` and `colorRefs` members removed from `document.json` as a reader that does not know them ignores them
- **THEN** the document opens with no error, the Post-it holds the text color `#0a7f5c` and the connector the stroke `#c0392b`, and no shape holds a reference

#### Scenario: Unreadable document colors are dropped
- **WHEN** a file whose `documentColors` holds an entry of slot 7, an entry of slot 2 with the hex `blue`, an entry of slot 3 with the hex `#ABCDEF` and a second entry of slot 3, and a Post-it with `"colorRefs": {"textColor": 9}`, is opened, and the user presses the Properties button
- **THEN** the file opens with no alert, slot 3 holds `#abcdef` from the first entry of slot 3, the five other slots are empty, the Post-it holds no reference, and the document is not modified

#### Scenario: A reference that does not match its slot is dropped on open
- **WHEN** a file whose slot 2 holds `#336699` holds a Post-it with the text color `#aa3300` and `"colorRefs": {"textColor": 2}`, and a rectangle with `"colorRefs": {"stroke": 5}` and slot 5 empty, is opened and saved again
- **THEN** the Post-it is drawn `#aa3300`, the history holds no step, the document is not modified after the open, and the saved `document.json` holds no `colorRefs` for either shape

#### Scenario: Saving document colors is repeatable
- **WHEN** the clock is fixed and a document with two filled slots and three referencing shapes is saved twice
- **THEN** the two files are byte for byte identical
