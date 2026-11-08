# Spec Delta

## Purpose

Defines the legend: one shape per page that lists the symbols the page actually uses, each with a miniature of its drawing and its name, derived from the page and never recorded, in the language of the document, so that a reader who does not know the unFIX symbols can read the board.

## MODIFIED Requirements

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

## ADDED Requirements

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

