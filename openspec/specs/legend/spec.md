# legend Specification

## Purpose

Defines the legend: one shape per document that lists the symbols the diagram actually uses, each with a miniature of its drawing and its name, derived from the document and never recorded, in the language of the document, so that a reader who does not know the unFIX symbols can read the board.

## Requirements

### Requirement: The Legend button inserts the legend or finds it

The system SHALL add one button named after the legend to the Facilitation tools group of the palette, right after the Text tile (see `icon-toolbar`). It is a command and not a tile: pressing it SHALL arm no tool and the button SHALL never be shown as pressed. It SHALL be an icon button with no visible word, with an accessible name and a tooltip in the language of the interface (see `i18n`), its pictogram taken from the open-license set of `assets/pictos/`, and the test id `palette-legend`. A page SHALL hold at most one legend, so that a document of several pages holds one for each page. When the current page holds none, pressing the button SHALL insert the legend so that its center is the center of the visible board, SHALL select it and nothing else, and SHALL be one undo step (see `undo-redo`). When the current page already holds a legend, pressing the button SHALL insert nothing: it SHALL select the legend and nothing else and SHALL move the camera so that the center of the legend is the center of the visible board, at the zoom the camera already has, and that SHALL be neither an undo step nor a change of the document. Pressing the button SHALL NOT look at the other pages. Pressing the button while a shape is open for editing SHALL close the edit as any press on the palette does. The kind of the legend is a row of the table of definitions (see `shape-definitions`), not a tile: the palette keeps its 28 shape tiles.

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

### Requirement: The legend lists the symbols actually used

The system SHALL list in the legend one row for each symbol that its page actually uses, a miniature of the symbol on the left and its name on the right, and no row for a symbol that its page does not use. The rows SHALL be derived from the document by a rule of the editor, as a pure function of the shapes of its page, every time the document changes, and SHALL NOT be recorded anywhere: the document and the file hold the legend shape and no row (see `document-file`). The rows SHALL come in this order, and in the order of the table of definitions inside a heading:

1. the **Base types** used: one row for each of the four Base types of which a shape is drawn as a Base;
2. the **Turf types** used, the old Turf kind included, which is listed under its own name (see `unfix/05-base-turf-gouvernance.md`);
3. the **Crew types** used (seven);
4. the **Forum types** used (ten);
5. the **Investment Horizon stars** used (see `investment-stars`);
6. the **lifecycle stages** used: one row for each number that a lifecycle badge carries, in increasing order, and for the numbers 1 to 10 the row is named with the stage name (see `lifecycle-badges`);
7. the **Teaming Options** used (see `teaming-options`);
8. the **Lead avatar marker**, when at least one avatar has the Lead role, drawn as the light grey disc `#d8d8d8` with its double ring (P2 in `unfix/02-lire-le-schema.md`), named "Lead";
9. the **Base marker**, when at least one Base is drawn as a marker (see `base-marker`), drawn as a marker, named after it.

A symbol used by several shapes SHALL have one row. A Base drawn as a marker SHALL be listed by the Base marker row only and SHALL add no row for its type, so that a Base type appears when a Base is drawn as a Base. The legend SHALL NOT list the Post-its, the free texts, the images, the cards, the avatars that have the Member role, or itself: they are not symbols of the diagram. An avatar with the Lead role lists the Lead row only. The legend counts every shape of its page, whatever its parent, its group or its place on the board, and counts a shape that is hidden under another, and it counts no shape of another page. When its page holds no symbol to list, the legend SHALL show its header and a single line "No symbol yet" and no row. The names of the rows are interface text and follow the language of the document (see "The legend is named in both languages" in `i18n`). The choice of the rows follows the unFIX visual norm (`unfix/02-lire-le-schema.md`, section on proportions and layering): the legend states no unFIX rule and gives the user no warning.

#### Scenario: A Base, a Crew and a star give three rows in order
- **WHEN** the user creates a Value Stream Crew, then a Strongly Aligned Base, then a Maintenance star, then presses the Legend button, in English
- **THEN** the legend shows, after its header, exactly three rows in this order: "Strongly Aligned Base", "Value Stream Crew" and "Maintenance star"

#### Scenario: The rows are named in French
- **WHEN** the same document is shown in French
- **THEN** the three rows are named "Base fortement alignée", "Crew chaîne de valeur" and "Étoile Maintenance" in the same order

#### Scenario: The headings come in a fixed order
- **WHEN** a document holds a Steady Team, a lifecycle badge, a Maintenance star, a Market Forum, a Platform Crew, a House Turf, a Fully Segregated Base drawn as a Base, a Lead avatar and a second Base reduced to a marker with "Reduce to marker", created in that order, and the user presses the Legend button
- **THEN** the rows are, in this order, the Fully Segregated Base, the House Turf, the Platform Crew, the Market Forum, the Maintenance star, the lifecycle stage 1, the Steady Team, the Lead and the Base marker

#### Scenario: Two shapes of one kind give one row
- **WHEN** a document holds two Governance Crews and a legend
- **THEN** the legend holds one row named "Governance Crew"

#### Scenario: One row per lifecycle number used
- **WHEN** a document holds two lifecycle badges numbered 3, one numbered 1 and one numbered 12, and a legend
- **THEN** the legend holds three rows in this order: stage 1, stage 3 and stage 12, with the names "Stage 1: Initiation", "Stage 3: Formation" and "Stage 12", and no row for the other numbers

#### Scenario: A Base drawn as a marker is listed as a marker only
- **WHEN** a document holds a Strongly Aligned Base drawn as a marker and a legend
- **THEN** the legend holds one row, the Base marker, and no row named "Strongly Aligned Base"

#### Scenario: A marker and a Base both appear
- **WHEN** a document holds a Strongly Aligned Base drawn as a Base, a Loosely Aligned Base drawn as a marker and a legend
- **THEN** the legend holds the rows "Strongly Aligned Base" and "Base marker", and no row for the Loosely Aligned type

#### Scenario: The Lead row appears for a Lead avatar only
- **WHEN** a document holds a Member avatar and a legend, and then the user gives that avatar the Lead role
- **THEN** the legend holds no row first, and then holds the row "Lead"

#### Scenario: Notes, texts and ordinary avatars are not listed
- **WHEN** a document holds a Post-it, a free text, an avatar with the Member role and a legend
- **THEN** the legend shows its header and the line "No symbol yet" and no row

#### Scenario: An empty legend shows its header and one line
- **WHEN** the user presses the Legend button on an empty board
- **THEN** the legend shows the header "Legend" and the line "No symbol yet" under it and no other line

#### Scenario: A hidden shape is counted
- **WHEN** a Crew lies entirely under a Post-it and the legend is inserted
- **THEN** the legend holds the row of the Crew

### Requirement: The legend follows the document as it changes

The system SHALL update the rows of the legend as soon as the document changes, with no action from the user: when a symbol enters the document (a shape is created, pasted or duplicated, or a file is opened), when one leaves it (a shape is deleted or cut), when the symbol of a shape changes (its type, its number, its Lead role, its mode as a Base or as a marker), and when an undo or a redo brings one of these back. A row SHALL appear when its first shape appears and disappear when its last shape is gone. The change SHALL be part of the gesture that caused it: it SHALL add no undo step, an undo SHALL take the legend back to the rows it had before the gesture, and a redo SHALL give the rows of the gesture back (see `undo-redo`). The size of the legend SHALL follow its rows (see "The legend has an automatic size").

#### Scenario: Deleting the last Crew removes its row
- **WHEN** a document holds a Value Stream Crew and a Strongly Aligned Base and a legend, and the user deletes the Crew
- **THEN** the legend holds the row of the Base only

#### Scenario: Deleting one of two Crews keeps the row
- **WHEN** a document holds two Value Stream Crews and a legend, and the user deletes one of them
- **THEN** the legend still holds the row "Value Stream Crew"

#### Scenario: Changing the type of the only Base updates the row
- **WHEN** a document holds one Strongly Aligned Base and a legend, and the user selects the Base and presses the "Fully Segregated Base" button of its toolbar
- **THEN** the legend holds the row "Fully Segregated Base" and no row "Strongly Aligned Base"

#### Scenario: Creating a symbol adds its row
- **WHEN** the legend is on the board and the user creates a Platform Crew
- **THEN** the legend holds the row "Platform Crew" in its place in the order

#### Scenario: Changing the number of a badge changes the row
- **WHEN** a document holds one lifecycle badge numbered 1 and a legend, and the user presses "Next stage" in the badge toolbar
- **THEN** the legend holds the row of the stage 2 and none for the stage 1

#### Scenario: Undo and redo bring the rows back
- **WHEN** the legend is on the board, the user creates a Market Forum, presses undo once and then redo once
- **THEN** the legend holds the row "Market Forum" after the creation, no row for it after the undo, and the row again after the redo, and the legend itself is not removed by the undo

#### Scenario: Opening a file draws the legend of the file
- **WHEN** the user saves a document with a legend, a Governance Crew and a Market Forum, and a fresh window opens the file
- **THEN** the legend of the new window holds the rows "Governance Crew" and "Market Forum"

### Requirement: The legend is a free shape of automatic size

The system SHALL treat the legend as a free shape, like the Post-it: it is not a container, it is never contained and has no parent whatever lies under it, it is hit on its whole surface, it takes no part in the footprint of a Base (see `base-non-overlap`) and a Base dragged over it is not stopped, and it moves alone. It SHALL be drawn in the free stack of `stacking-order`, rank 100, which it shares with the Post-it, the free text, the image and the card (see `unfix-shapes`): in front of the Bases, the Forums, the Turf, the Crews, the avatars and every other unFIX element, at the place among the free elements that the document holds, which the user changes with the commands of `stacking-order`; a new legend SHALL be created on top of the free stack. The user SHALL be able to move it by dragging it, with the magnet, the guides and the arrow keys applying as to any shape (see `grid-snap`, `alignment-guides` and `board-interaction`), and a move SHALL be one undo step. The legend SHALL NOT rotate and SHALL be resized by no handle and by no command: it shows no resize handle when selected, and the size commands of `selection-composition` (same width, same height) SHALL leave it as they leave a star, so that no command changes its size. Its size is automatic: it is 300 document units wide and its height is 56 document units plus 28 for each row, or for the empty line, so that a legend of three rows is 140 high and an empty legend 84. The top left corner of the legend stays where it is when its height changes. The size SHALL be the one of the rows at every moment, after an undo, a redo, a paste or an open, and SHALL be written in the file like the size of any shape (see `document-file`). The legend is a kind of the editor and not an unFIX symbol: its size and its look are editor choices.

#### Scenario: The legend is created at its automatic size
- **WHEN** the user presses the Legend button on an empty board
- **THEN** the legend is 300 wide and 84 high

#### Scenario: The height follows the rows
- **WHEN** a document holds a Value Stream Crew, a Strongly Aligned Base and a Maintenance star and the user presses the Legend button
- **THEN** the legend is 300 wide and 140 high

#### Scenario: A new row grows the legend downward
- **WHEN** the legend is on the board at a given place and the user creates a Platform Crew
- **THEN** the legend is 28 document units higher, its top left corner has not moved, and its width has not changed

#### Scenario: Moving the legend is one undo step
- **WHEN** the user drags the legend 100 pixels to the right, releases and presses undo once, then redo once
- **THEN** the legend is back at its place from before the drag after the undo, at the dragged place after the redo, and it has not changed size

#### Scenario: The legend shows no resize handle
- **WHEN** the legend is the only selected shape
- **THEN** the selection outline is shown, and neither a resize handle nor a rotation handle is shown, so that the legend can be neither resized nor turned by hand

#### Scenario: A size command leaves the legend as it is
- **WHEN** the user selects a Crew bar and Shift-clicks the legend, then presses "Same width"
- **THEN** the legend is still 300 wide and the Crew bar has not changed

#### Scenario: The legend has no parent
- **WHEN** the legend is inserted with its center on a Crew bar that lies inside a Base, and the user drags the Base
- **THEN** the legend has no parent and has not moved

#### Scenario: A Base is not stopped by the legend
- **WHEN** a legend lies where a Base would go and the user drags a Base across it
- **THEN** the Base follows the pointer without stopping and the legend has not moved

#### Scenario: The legend is drawn in front of the Crews
- **WHEN** a legend is inserted over a Capability Crew
- **THEN** the legend is after the Crew in the paint order, and a click on the legend selects the legend

#### Scenario: The legend can be sent behind a Post-it
- **WHEN** a legend lies over a Post-it that it overlaps and the user selects the legend and presses `[`
- **THEN** the legend is before the Post-it in the paint order and still after every unFIX shape

#### Scenario: The legend is hit on its whole surface
- **WHEN** the user clicks the middle of the legend, between two rows
- **THEN** the legend is the only selected shape

### Requirement: Deleting the legend is a deletion like any other

The system SHALL delete the legend with the Delete key or the Delete button of the toolbar, like any shape, as one undo step (see `undo-redo`), after which the Legend button inserts a new legend again. The legend that an undo gives back SHALL show the rows of the document at that moment and not the rows it had when it was deleted. Deleting a shape that the legend lists SHALL NOT delete the legend, and deleting the legend SHALL delete no other shape.

#### Scenario: Delete removes the legend
- **WHEN** a legend is on the board and the user selects it and presses Delete
- **THEN** the document holds no legend, and the Legend button inserts one again when pressed

#### Scenario: Undo of a deletion gives the legend back with the current rows
- **WHEN** a legend is on the board, the user deletes it, creates a Platform Crew, and presses undo twice
- **THEN** the legend is back, the Platform Crew is gone, and the legend shows the line "No symbol yet" and no row

#### Scenario: Deleting a listed shape keeps the legend
- **WHEN** a document holds a Platform Crew and a legend, and the user deletes the Crew
- **THEN** the legend is still on the board and holds the line "No symbol yet"

### Requirement: The legend is named in the language of the document, English by default

The system SHALL write the header, the line of an empty legend and the names of the rows in the language of the document, which is the language of the window that shows it (see "The interface speaks English unless the document records French" in `i18n`): French when the document records French, and English otherwise, including when it records none, whatever the locale of the host. Switching the language SHALL relabel the legend at once and SHALL change nothing else. The unFIX terms stay in English in both languages, and the French names of the types are those of the French cards that the dictionaries already hold (see `unfix/cartes/README.md` and "unFIX terms are not translated" in `i18n`). The legend SHALL hold no text of its own: it has no text field, no text box and cannot be opened for editing, so that the names cannot go out of step with the dictionaries.

#### Scenario: A French document gives a French legend
- **WHEN** the board is opened on a new document, the user chooses "Français" in the Language selector of the Properties dialog and applies it, and inserts a legend after creating a Governance Crew
- **THEN** the header reads "Légende" and the row reads "Crew gouvernance"

#### Scenario: A French locale gives an English legend
- **WHEN** the board is opened on a new document with a French locale and the user inserts a legend after creating a Governance Crew
- **THEN** the header reads "Legend" and the row reads "Governance Crew"

#### Scenario: Switching the document language relabels the legend
- **WHEN** a legend with a Strongly Aligned Base is shown in English and the user switches to French in the Properties dialog or in the View menu
- **THEN** the header reads "Légende" and the row reads "Base fortement alignée", and the legend has not moved and is still selected if it was

#### Scenario: A document that records French opens a French legend
- **WHEN** the user saves a document whose language is French, with a legend, and a fresh window whose host locale is English opens the file
- **THEN** the legend of the new window is written in French

#### Scenario: The legend cannot be opened for editing
- **WHEN** the user double clicks the legend, then selects it and presses Enter
- **THEN** no text is open for editing and the legend holds no text

### Requirement: The legend belongs to its page

The system SHALL treat the legend as a shape of the page that holds it: it SHALL list the symbols of that page and of no other, SHALL be drawn only while that page is current, SHALL be exported with that page, and SHALL follow every change of that page, including an undo or a redo that makes the page current (see "An undo or a redo of a step of another page makes that page current" in `undo-redo`). Two pages MAY each hold a legend. A page created or duplicated holds no legend, except that a duplicate of a page that holds one holds one (see "Duplicating a page" in `pages`). Switching to a page SHALL NOT insert, move or select a legend.

#### Scenario: Each page lists its own symbols
- **WHEN** the first page holds a Governance Crew and a legend, and the second page holds a Market Forum and a legend
- **THEN** the legend of the first page holds the row "Governance Crew" and none for the Forum, and the legend of the second page holds the row "Market Forum" and none for the Crew

#### Scenario: The Legend button inserts one per page
- **WHEN** the user presses the Legend button on the first page, creates a second page and presses the Legend button there
- **THEN** each page holds exactly one legend

#### Scenario: The Legend button ignores the legend of another page
- **WHEN** the first page holds a legend, and the user creates a second page, scrolls far away on it, and presses the Legend button
- **THEN** the second page holds a new legend at the center of the visible board, it is the only selected shape, and the legend of the first page has not moved

#### Scenario: A change on another page does not change the legend
- **WHEN** the first page holds a legend and the user draws a Platform Crew on the second page
- **THEN** the legend of the first page still holds no row for the Platform Crew

#### Scenario: Undoing a step of another page updates its legend
- **WHEN** the first page holds a legend, the user draws a Market Forum on it, switches to the second page, and presses undo once
- **THEN** the first page is current, the Forum is gone, and the legend holds the line "No symbol yet"

#### Scenario: The duplicate of a page with a legend has a legend
- **WHEN** the first page holds a legend and a Governance Crew, and the user duplicates the page
- **THEN** the new page holds one legend with the row "Governance Crew"

### Requirement: Each exported page carries its own legend

The system SHALL draw, in the file of a page of an export of all pages (see "The All pages checkbox exports every page, one file each" in `export`), the legend of that page only, with the rows that the legend of that page derives from the shapes of that page (see "The legend belongs to its page"), exactly as the export of that page alone would draw it: the same header, the same rows, in the language of the document. The file of a page that holds no legend SHALL hold no legend, whatever the other pages hold. The legend of a page SHALL NOT list a symbol that only another page uses, and building the files SHALL NOT insert, move, select or change a legend on any page.

#### Scenario: The exported legend of a page ignores the other pages
- **WHEN** the first page holds a Governance Crew and a legend, the second page holds a Market Forum and a legend, and the user exports all pages as SVG
- **THEN** the file of the first page holds the header "Legend" and the row "Governance Crew" and no row "Market Forum", and the file of the second page holds the row "Market Forum" and no row "Governance Crew"

#### Scenario: A page without a legend exports none
- **WHEN** the first page holds a Governance Crew and a legend, the second page holds a Market Forum and no legend, and the user exports all pages as SVG
- **THEN** the file of the second page holds no legend and no text "Legend", and the file of the first page holds its legend

#### Scenario: A French document exports a French legend on every page
- **WHEN** a document whose language is French holds a legend and a Governance Crew on each of two pages, and the user exports all pages as SVG
- **THEN** each of the two files holds the header "Légende" and the row "Crew gouvernance", and no English name of the legend

### Requirement: The legend does not list the free shapes

The system SHALL NOT list the free shapes of `shapes` — the ovals, the rectangles, the diamonds and the triangles — in the legend: they are not symbols of the diagram, as the Post-its, the free texts, the images and the cards are not (see "The legend lists the symbols actually used"). Their definitions state no heading of the legend (see `shape-definitions`). Creating, changing or deleting a free shape SHALL NOT change the rows of the legend, on the board or in an export.

#### Scenario: A page of free shapes gives an empty legend
- **WHEN** a page holds an oval, a rectangle, a diamond and a triangle and the user presses the Legend button, in English
- **THEN** the legend shows its header and the single line "No symbol yet"

#### Scenario: A free shape adds no row beside a symbol
- **WHEN** a page holds a Value Stream Crew, a rectangle and a legend, and the user draws a triangle
- **THEN** the legend still shows one row, "Value Stream Crew"

### Requirement: The legend does not list the connectors

The system SHALL NOT list the connectors of `connectors` in the legend: they are an annotation outside the unFIX norm and not a symbol of the diagram (V9, `unfix/02-lire-le-schema.md`), as the Post-its and the free shapes are not (see "The legend lists the symbols actually used"). Their definition states no heading of the legend (see `shape-definitions`). Adding, changing or deleting a connector SHALL NOT change the rows of the legend, on the board or in an export.

#### Scenario: A page of connectors gives an empty legend
- **WHEN** a page holds a connector with two free ends and nothing else, and the user presses the Legend button, in English
- **THEN** the legend shows its header and the single line "No symbol yet"

#### Scenario: A connector adds no row beside a symbol
- **WHEN** a page holds two Value Stream Crews joined by a connector and a legend
- **THEN** the legend shows one row, "Value Stream Crew"

### Requirement: The legend does not list the frames

The system SHALL NOT list the frames of `frames` in the legend: a frame marks a slide of a presentation and is not a symbol of the diagram, as the Post-its, the free shapes and the connectors are not (see "The legend lists the symbols actually used"). Their definition states no heading of the legend (see `shape-definitions`). Creating, moving, resizing, renaming or deleting a frame SHALL NOT change the rows of the legend, on the board or in an export, and a frame SHALL NOT change the place or the size of the legend.

#### Scenario: A page of frames gives an empty legend
- **WHEN** a page holds two frames and nothing else, and the user presses the Legend button, in English
- **THEN** the legend shows its header and the single line "No symbol yet"

#### Scenario: A frame adds no row beside a symbol
- **WHEN** a page holds a Value Stream Crew, a legend and a frame around them, and the user creates a second frame
- **THEN** the legend still shows one row, "Value Stream Crew"

### Requirement: The legend draws its rows with the figures of the shapes

The system SHALL draw the legend as one column: a header with the name of the legend, then one line per row, or the line of the empty legend. The legend SHALL be drawn on a white card with a thin grey border (an editor choice, `unfix/` does not define the legend), with the header in the font and the text colour of the interface and the names left aligned after the miniatures. The miniature of a row SHALL be drawn by the same figure code as the shape it stands for, at a small scale, in a cell of 24 by 24 document units, with the ratio of its kind kept and centred in the cell, so that the legend never shows a symbol drawn differently from the board: every Crew type, whatever its orientation, as the same square with rounded corners filled with the color of its type and drawn with the thick black outline (V2 and V3 in `unfix/02-lire-le-schema.md`, so that only the color tells the Crew types apart and the orientation of the Crew on the board is not repeated in the legend), a Forum as a white card with its double outline whose colored rim is wide enough to read at the size of the legend (a band of at least 3 screen pixels beyond the black line, for each of the Forum types), the Forum on the board being drawn as before, a Turf in grey, a Base as the outline of its type with the pattern of its type, a star with its colour and its letter, a stage as the disc of its colour with its number and its icon, a Teaming Option as its circle, its dots and its arrows, the Lead row as the light grey disc `#d8d8d8` with its double ring and no face, and the Base marker row as a marker (a ring with a house inside) with no name below. A miniature SHALL hold no text of its own except the letter of a star and the number of a stage. A name wider than its field SHALL be cut at the edge of the legend and SHALL NOT widen it. The legend SHALL cast the shadow of every element under its card (see `shape-shadows`), and its miniatures and its names SHALL cast none of their own; it SHALL show no pictogram of its own and no disc, and SHALL show the selection outline of any shape when it is selected.

#### Scenario: A Crew miniature is the Crew drawing
- **WHEN** a document holds a Governance Crew and a legend
- **THEN** the miniature of its row is a rounded square filled with `#5abdfa` and outlined in black

#### Scenario: Every Crew type has the same rounded square
- **WHEN** a document holds one Crew of each of the seven types, drawn in their own orientation (horizontal bars, vertical bars and a Capability block), and a legend
- **THEN** the legend shows seven Crew rows whose miniatures are all squares with rounded corners of the same size and the same corner radius, each filled with the color of its type (`#fad45a`, `#5abdfa`, `#5afa84`, `#715afa`, `#fa5ad0`, `#e7fa5a`, `#fa5a5a`) and outlined in black, so that the seven miniatures differ by their fill only

#### Scenario: The Crew rows keep their names, their order and their count
- **WHEN** the same document is shown in French
- **THEN** the seven Crew rows are in the order of the table of definitions, each named in French, and the legend is as high as before (56 document units plus 28 for each row)

#### Scenario: A Forum miniature keeps its shape and shows a wide rim
- **WHEN** a document holds a Regional, a Functional, a Market and a Technological Forum and a legend
- **THEN** each of the four Forum miniatures is a white card with a black outline, and its colored rim (`#c3fdbb`, `#fdedbb`, `#bbe4fd` and `#fdbbec`) shows a band of at least 3 screen pixels beyond the black line

#### Scenario: The Forum on the board keeps its rim
- **WHEN** a document holds a Market Forum and a legend
- **THEN** the rim of the Forum on the board is not wider than before, and is narrower than the rim of its miniature in the legend

#### Scenario: A Base miniature carries the pattern of its type
- **WHEN** a document holds a Strongly Aligned Base and a Fully Segregated Base drawn as Bases and a legend
- **THEN** the miniature of the first row has long dashes and the miniature of the second has dots

#### Scenario: A stage miniature is the badge
- **WHEN** a document holds a lifecycle badge numbered 4 and a legend
- **THEN** the miniature of its row is a disc filled with `#033d61` with a white 4 and a small round icon touching its edge

#### Scenario: A star miniature is the star
- **WHEN** a document holds an Improvement star and a legend
- **THEN** the miniature of its row is an 8-point star filled with `#c29506` and outlined in black with a white letter I

#### Scenario: A Teaming Option miniature is the stamp
- **WHEN** a document holds a Dynamic Team and a legend
- **THEN** the miniature of its row is a circle with a dashed outline, four black dots and two long arrows

#### Scenario: The Lead miniature is a grey disc with a double ring
- **WHEN** a document holds a Lead avatar and a legend
- **THEN** the miniature of the row "Lead" is a disc filled with `#d8d8d8` with a double ring, and it shows no face

#### Scenario: The Base marker miniature is a marker
- **WHEN** a document holds a Base drawn as a marker and a legend
- **THEN** the miniature of the row "Base marker" is a ring with a house inside, and no name is drawn below the ring

#### Scenario: A long name is cut
- **WHEN** a document holds a Business Unit Turf and a legend in French
- **THEN** the name is drawn on one line inside the card of the legend, and the legend is not wider than before

#### Scenario: The legend casts the shadow under its card
- **WHEN** the shadows switch is on and a legend that lists a Governance Crew is on the board
- **THEN** the card of the legend is drawn with the shadow of every element, the board just under the bottom edge of the card is darker than the board color, and the miniature and the name of the row are drawn outside the shadowed card with no shadow of their own

### Requirement: The legend is exported like the other shapes

The system SHALL export the legend (see `export`) as a shape like the others, drawn by the same figure code as on the board from the rows it derives at that moment, in the language of the document, so that the exported legend never shows a symbol, a name or a count that the board does not show. The file SHALL hold the header, the line of the empty legend or one line per row, and the miniatures of the rows with the shapes, colors, patterns and letters that the legend draws (see "The legend draws its rows with the figures of the shapes"), and the legend SHALL be in the paint order of the board, in front of the shapes of a lower rank. The legend SHALL cast in the file the shadow that it casts on the board (see `shape-shadows`), under its card only, and its card SHALL be inside the box of the export with the margin and the extent of its shadow while the shadows switch is on. A legend that is selected on the board SHALL be exported without its selection outline. The export SHALL NOT recompute the rows in a second place: it SHALL take the drawing of the legend that the board holds.

#### Scenario: The exported legend lists the symbols used
- **WHEN** a document holds a Governance Crew and a Strongly Aligned Base and a legend, and the user exports an SVG
- **THEN** the file holds the header "Legend" and the rows "Governance Crew" and "Strongly Aligned Base" as text, and a miniature filled with `#5abdfa` for the first row

#### Scenario: The exported legend is in the language of the document
- **WHEN** a document whose language is French holds a Governance Crew and a legend, and the user exports an SVG
- **THEN** the file holds the header "Légende" and the row "Crew gouvernance", and no English name of the legend

#### Scenario: The exported legend casts the shadow under its card
- **WHEN** the shadows switch is on, the document holds a legend, and the user exports an SVG
- **THEN** the card of the legend in the file refers to the shadow filter of the file, and its miniatures and its names do not

#### Scenario: The legend counts in the box of the export
- **WHEN** a document holds a legend at (0, 0) of size 300 by 84 and nothing else, with the shadows switch off, and the user exports an SVG
- **THEN** the view box is -32 -32 364 148

#### Scenario: A selected legend is exported without its outline
- **WHEN** the legend is the only selected shape and the user exports an SVG
- **THEN** the file holds the legend and no selection outline

### Requirement: The names of the legend follow the legend size of the document

The system SHALL draw the names of the rows of the legend at the size the document gives to the legend (see "The document gives a text size to each family of elements" in `text-style`), and its header at that size times 14 / 12, rounded to the nearest whole number; when the document gives none, the names SHALL be drawn at 12 and the header at 14, as today. The sizes are document units, like the rest of the legend. The legend holds no size of its own. The size of the legend SHALL stay the one of "The legend is a free shape of automatic size" — 300 wide, 56 plus 28 for each row high — whatever its text size: a name wider than its field SHALL still be cut at the edge of the legend (see "The legend draws its rows with the figures of the shapes"), and a size taller than a row SHALL be drawn beyond the row, visible and not cut. The miniatures SHALL NOT change. The exports SHALL draw the legend at the same sizes as the board.

#### Scenario: Legend at 10 draws the names at 10 and the header at 12
- **WHEN** a document holds a Governance Crew and a legend, and the user sets the legend size to 10 in the Properties dialog and presses Apply
- **THEN** the name of the Governance Crew row is drawn at 10, the header at 12, and the legend is still 300 by 84

#### Scenario: Without a legend size the legend keeps 12 and 14
- **WHEN** a document that gives the legend no size holds a Governance Crew and a legend
- **THEN** the name of the row is drawn at 12 and the header at 14

#### Scenario: The header is rounded
- **WHEN** the user sets the legend size to 20 and presses Apply
- **THEN** the header of the legend is drawn at 23

#### Scenario: The exported legend keeps its sizes
- **WHEN** the legend size is 10, the page holds a Governance Crew and a legend, and the user exports the page as SVG
- **THEN** in the SVG file the name of the row is drawn at 10 and the header at 12
