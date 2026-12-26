## MODIFIED Requirements

### Requirement: Each page has a tool set of four families in two columns

The system SHALL give every page a **tool set**: for each of two columns, **Owner** and **Participants**, which of four **tool families** the page offers. The families SHALL be, in this order: **unFIX** — the tiles of the Base and Turf, Crews, Forums, Avatars and Annotations groups and the Legend and Cards buttons, that is the unFIX symbols, avatars, annotations, cards and legend (see `unfix/02-lire-le-schema.md`); **Common** — the Post-it tile, the Text tile and the Import image button, and the Post-it button of the touch toolbar of a tablet; **Diagram** — the tiles of the Shapes group and the connection handles that draw a connector (see `connectors`, "A selected element shows four connection handles"); **Presentation** — the Frame tile and the Presentation button of the Display group (see `presentation`). The **Owner** column SHALL apply to a page of a local document that is not view-only and to a page joined to an online board as an owner, a co-owner included; the **Participants** column SHALL apply to a page joined as a guest; a reader, and every view-only mode (a phone), SHALL be offered no family whatever the columns (see `icon-toolbar`, "A reader is offered no palette"). A page that holds no tool set — every page of a document written before this change, and the page of a new document — SHALL offer the four families in both columns. Any combination SHALL be allowed, the four families hidden in a column included. The tool set SHALL be a visibility preference of the page and nothing else: it SHALL NOT change the shapes, the symbols of the table, the existing elements of any page, the rights of a role, or what a role may do to an existing element (see `icon-toolbar`, "Existing elements stay editable whatever the tool set"). The laser pointer and the Hand tool SHALL NOT belong to any family. A created page SHALL take both columns of the tool set of the page that was current when it was created; a duplicated page SHALL take both columns of the page it copies, whatever page is current.

#### Scenario: Every tile belongs to one family
- **WHEN** the family of each kind of the table of definitions is read
- **THEN** every kind of the Base, Turf, Crew, Forum, Avatar, Annotation and teaming families is in the unFIX family, the Post-it and the Text are in the Common family, the free shapes are in the Diagram family and the Frame is in the Presentation family

#### Scenario: A new document offers every family
- **WHEN** the board is opened on a new document and the user opens the Tools dialog of "Page 1"
- **THEN** the eight switches are on, and the palette shows its seven groups

#### Scenario: Hiding a family in the Owner column changes the palette of a local document
- **WHEN** the user turns the unFIX switch of the Owner column off in the Tools dialog of the current page of a local document
- **THEN** the palette shows no Base and Turf, Crews, Forums, Avatars or Annotations group, and no Legend or Cards button, and the Post-it, Text and Frame tiles, the Import image button and the Shapes group are still shown

#### Scenario: The Participants column does not change a local document
- **WHEN** the user turns the four switches of the Participants column off in the Tools dialog of the current page of a local document
- **THEN** the palette still shows its seven groups and its three buttons

#### Scenario: All four families can be hidden
- **WHEN** the user turns the four switches of the Owner column off in the Tools dialog of the current page of a local document
- **THEN** no palette is drawn, no Presentation button is shown, and the laser pointer toggle and the Hand tool button of the zoom cluster are still shown

#### Scenario: The tool set belongs to its page
- **WHEN** the user turns the Diagram switch of the Owner column off in the Tools dialog of "Page 1", creates a page from the list, turns the Diagram switch of the Owner column on in the Tools dialog of "Page 2", and switches to "Page 1"
- **THEN** the palette shows no Shapes group on "Page 1", and switching to "Page 2" shows the Shapes group

#### Scenario: A created page takes the tool set of the current page
- **WHEN** the current page hides the Diagram family in its Owner column and the Common family in its Participants column, and the user creates a page from the page list
- **THEN** the new page is current, the palette shows no Shapes group, and its Tools dialog shows the Diagram switch of the Owner column and the Common switch of the Participants column off and the six others on

#### Scenario: A duplicated page keeps the tool set of its original
- **WHEN** "Today" is current with every family shown, "Target" hides the Presentation family in its Owner column and the unFIX family in its Participants column, and the user duplicates "Target" from its menu of actions
- **THEN** "Target copy" is current, the palette shows no Frame tile, its Tools dialog shows the Presentation switch of the Owner column and the unFIX switch of the Participants column off, and "Today" still shows every family

#### Scenario: Hiding a family changes no element
- **WHEN** the current page holds a Base, a Post-it, a rectangle and a frame, and the user turns the four switches of the Owner column off
- **THEN** the page still holds the Base, the Post-it, the rectangle and the frame at the same places, with the same texts and styles
