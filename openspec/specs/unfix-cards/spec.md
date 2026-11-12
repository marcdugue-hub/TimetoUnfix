# unfix-cards Specification

## Purpose
Lets the user put the official unFIX cards on the board for presentations: a Cards button opens a dialog with one tab per deck, a click adds a card or a whole deck in the language of the document, and every card is drawn with a banner that carries the attribution of its license. A card is an image of the document with that banner.

## Requirements

### Requirement: The Cards button opens the cards dialog

The system SHALL add one button named after the cards to the Facilitation tools group of the palette, right after the Legend button and right before the Import image button (see `icon-toolbar`, `legend` and `image-import`). It is a command and not a tile: pressing it SHALL arm no tool and the button SHALL never be shown as pressed. It SHALL be an icon button with no visible word, with an accessible name and a tooltip in the language of the interface (see `i18n`), its pictogram taken from the open-license set of `assets/pictos/`, and the test id `palette-cards`. Pressing it SHALL open the cards dialog (see "The cards dialog is docked and leaves the board usable") when it is closed and SHALL close it when it is open, so that the button is a toggle; either press SHALL end an open text edit session as any press on the palette does, and SHALL NOT change the document, the selection, the armed tool, the camera or the history. The button SHALL be reachable and operable with the keyboard. The kind of a card is a row of the table of definitions (see `shape-definitions`), not a tile: the palette keeps its 28 shape tiles.

#### Scenario: The Cards button follows the Legend button
- **WHEN** the board is opened
- **THEN** the Cards button is the item right after the Legend button in the Facilitation tools group, the Import image button is the item right after it, it shows no visible text, and the palette still shows 28 shape tiles

#### Scenario: The button opens the dialog
- **WHEN** the user presses the Cards button
- **THEN** the cards dialog is shown, the button is not pressed and no creation tool is armed

#### Scenario: A second press closes the dialog
- **WHEN** the cards dialog is open and the user presses the Cards button, and then presses it again
- **THEN** the first press closes the dialog, the focus is on the Cards button, the button is not pressed and the document and the history are unchanged, and the second press opens the dialog again on its first tab

#### Scenario: The button works with the keyboard
- **WHEN** the focus is on the Cards button and the user presses Enter
- **THEN** the cards dialog is shown

#### Scenario: Opening the dialog leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed and the user presses the Cards button
- **THEN** the Crew bar is still selected, the tool is still armed, the document, the camera and the history are unchanged, and the dialog is shown

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Cards button
- **THEN** the edit is closed, the Post-it keeps "Plan", and the dialog is shown

### Requirement: The cards dialog holds one tab per deck

The system SHALL show the deck tabs of the catalog (see "The catalog lists the decks and the cards") in this order, one tab per deck, eight in all: Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options and Time Commitments (`unfix/cartes/README.md`). The label of a tab SHALL be the name of the deck in the language of the document (see `i18n`), and the name in the other language SHALL be its tooltip. The first tab SHALL be selected each time the dialog opens. Each tab SHALL show the thumbnails of its deck and nothing of the other decks, one button per card in the order of the catalog, the introduction card first, with the title of the card in the language of the document as its accessible name and its tooltip, and an "Add the whole deck" button (see "Adding the whole deck puts it on the board in a grid"). A thumbnail is the only control that adds one card: the dialog SHALL hold no other per-card control, such as an "Add" button beside a thumbnail. The tabs SHALL be operable with the keyboard: Tab reaches the tab list, the left and right arrows move the selection from one tab to the next, the selected tab is exposed to assistive technology, and every thumbnail and the deck button are reachable with Tab and pressed with Enter or Space. The panel of the selected tab SHALL scroll when the window is too short to show it all, while the tab list, the deck button and the close button stay visible.

#### Scenario: The dialog shows eight tabs
- **WHEN** the user presses the Cards button in English
- **THEN** the dialog shows eight tabs named Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options and Time Commitments, in that order, and the first is selected

#### Scenario: A tab shows its deck
- **WHEN** the user presses the Base Types tab
- **THEN** the dialog shows five thumbnails, the introduction card first and then the four Base cards, and no thumbnail of another deck

#### Scenario: A tab shows the number of cards of its deck
- **WHEN** the user presses each tab in turn
- **THEN** the thumbnails are 8, 11, 5, 21, 20, 7, 5 and 5 in the order of the tabs

#### Scenario: The dialog opens on the first tab
- **WHEN** the user presses the Forum Types tab, closes the dialog and opens it again
- **THEN** the Crew Types tab is selected

#### Scenario: The tabs work with the keyboard
- **WHEN** the dialog is open, the focus is on the Crew Types tab and the user presses the right arrow key
- **THEN** the Forum Types tab is selected and its thumbnails are shown

#### Scenario: A thumbnail is a button named after its card
- **WHEN** the dialog is open on the Crew Types tab in English
- **THEN** the second thumbnail is a button named after the Value Stream Crew card, with a tooltip of the same name

#### Scenario: A thumbnail is the only way to add one card
- **WHEN** the dialog is open on the Crew Types tab in English
- **THEN** the panel of the tab holds exactly eight buttons, each a thumbnail named after its card, no button of the dialog is named "Add" or "Add card", and the only other control that adds cards is the "Add the whole deck" button

#### Scenario: A thumbnail is pressed with the keyboard
- **WHEN** the focus is on the second thumbnail of the Crew Types tab and the user presses Enter
- **THEN** one card is added to the board and the dialog is still open

#### Scenario: The deck tab names are in the language of the document
- **WHEN** the document is in French and the user presses the Cards button
- **THEN** the first tab is named "Types d'équipes" and its tooltip reads "Crew Types"

#### Scenario: The dialog scrolls in a short window
- **WHEN** the window is 400 pixels high, the Dependency Breakers tab is selected and the user scrolls its panel to the end
- **THEN** the last thumbnail is visible, and the tab list, the "Add the whole deck" button and the close button are still visible

### Requirement: The thumbnails show the cards in the language of the document

The system SHALL show each thumbnail with the official card in the language of the document (see "The language of the document travels in the file" in `document-file`): the French card when the document is French, the English card otherwise. A card that the French set does not have (the three blank Role Attributes cards, see `unfix/cartes/README.md`) SHALL be shown with its English picture in a French document. The thumbnails SHALL be loaded when they are about to be shown: opening the dialog SHALL request the pictures of the selected tab only, pressing another tab SHALL request those of that tab, and the page SHALL request no card picture before the dialog is first opened (see "The card files are loaded on demand").

#### Scenario: The thumbnails of an English document are English cards
- **WHEN** the document is in English and the Crew Types tab is shown
- **THEN** the picture of each thumbnail is the file of the English card of the same name under `assets/cards/en/crew-types/`

#### Scenario: The thumbnails of a French document are French cards
- **WHEN** the document is in French and the Crew Types tab is shown
- **THEN** the picture of each thumbnail is the file of the French card of the same name under `assets/cards/fr/crew-types/`

#### Scenario: A card without a French picture shows the English one
- **WHEN** the document is in French and the Role Attributes tab is shown
- **THEN** the dialog shows 20 thumbnails, and the thumbnails of the three blank cards show the English pictures

#### Scenario: Only the shown tab is requested
- **WHEN** the board is opened, the user presses the Cards button and the page has requested no card before
- **THEN** the pictures requested are those of the eight cards of the Crew Types tab, and after the user presses the Forum Types tab the 11 cards of that tab are requested too and no other

### Requirement: A click on a card puts it on the board

The system SHALL add to the board, when the user presses the thumbnail of a card, one shape of the kind `card` (see "A card is an image with a banner") showing that card in the language of the document, at the center of the visible board at every camera position and zoom level, and SHALL select that card and nothing else. The next cards added after it SHALL be cascaded: while a card already has its center on the place of the new one, the new one SHALL be placed 24 document units to the right and 24 below that place, so that three presses on the same thumbnail, or on three thumbnails, give three cards 24 units apart. A card the user moved away SHALL leave its place free. The card SHALL be created at the default size of its kind, on top of the shapes it overlaps in the paint order of the images (see `shape-definitions`), and SHALL take as its parent the topmost container under its center, as any created shape does (see `shape-lifecycle`). The picture of the card SHALL be stored as an asset of the document, by the same pipeline as an imported image (see `image-import`): a card added twice is two shapes and one asset. The press SHALL be one undo step (see `undo-redo`). A press SHALL end an open text edit session as any other command does. The press SHALL NOT change the camera.

#### Scenario: A click adds a card at the center of the view
- **WHEN** the user opens the dialog and presses the thumbnail of the Value Stream Crew card
- **THEN** one card is added, 200 wide and 214 high, its center is the center of the visible board within one hundredth of a document unit, it is the only selected shape, and its banner is drawn under its picture

#### Scenario: The card is placed at the center at any camera
- **WHEN** the user pans the board, zooms to 50 percent, opens the dialog and presses a thumbnail
- **THEN** the center of the card is the center of the visible board, within one hundredth of a document unit

#### Scenario: Clicking three times cascades the cards
- **WHEN** the user presses the thumbnail of the same card three times
- **THEN** the board holds three cards, the second 24 units right and 24 below the first and the third 24 right and 24 below the second, the third is the only selected shape, and the three share one asset

#### Scenario: Different cards cascade too
- **WHEN** the user presses the thumbnails of three different cards of the Crew Types deck
- **THEN** the board holds three cards, each 24 units right and 24 below the one before

#### Scenario: A card that was moved leaves its place free
- **WHEN** the user presses a thumbnail, drags the card 300 pixels to the right, and presses a thumbnail again
- **THEN** the second card is centered on the center of the visible board, not 24 units from the first

#### Scenario: A click clears the former selection
- **WHEN** a Crew bar is selected and the user presses a thumbnail
- **THEN** the card is the only selected shape

#### Scenario: A card over a Turf belongs to it
- **WHEN** a Turf lies at the center of the view and the user presses a thumbnail
- **THEN** the card has the Turf as its parent

#### Scenario: A card outside every container has no parent
- **WHEN** the user presses a thumbnail on an empty board
- **THEN** the card has no parent

#### Scenario: A click ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the dialog is opened and a thumbnail is pressed
- **THEN** the Post-it keeps "Plan" and the card is added

#### Scenario: A French document adds the French card
- **WHEN** the document is in French and the user presses the thumbnail of the Value Stream Crew card
- **THEN** the picture of the card is the French card of the same name, and its banner reads "Carte officielle unFIX · © M3K · CC BY-NC-SA"

#### Scenario: A blank role card is added in English in a French document
- **WHEN** the document is in French and the user presses the thumbnail of the blank card "Your Role 1" of the Role Attributes deck
- **THEN** a card is added whose picture is the English card, and its banner is the French one

### Requirement: Adding the whole deck puts it on the board in a grid

The system SHALL add, when the user presses the "Add the whole deck" button of a tab, one `card` shape for each card of the deck, the introduction card included, in the order of the catalog, in the language of the document. The cards SHALL be laid out in a grid of four columns filled row by row, each cell the size of a card (200 by 214), the cells 24 document units apart in both directions, and the grid SHALL be centered on the center of the visible board at every camera position and zoom level (the whole block of rows and columns, not each row: the last row, when it is not full, starts at the first column). All the cards SHALL be selected and nothing else. Each card SHALL take its parent from its own center. The whole deck SHALL be one undo step. A deck pressed twice SHALL give two grids on top of each other and one asset per distinct picture. The button SHALL end an open text edit session.

#### Scenario: A deck is added in a grid of four columns
- **WHEN** the user presses "Add the whole deck" on the Crew Types tab
- **THEN** the board holds eight cards, four in the first row and four in the second, each cell 200 by 214, the columns 24 units apart and the rows 24 units apart, and all eight are selected

#### Scenario: The grid is centered on the view
- **WHEN** the user pans the board, zooms to 50 percent and presses "Add the whole deck" on the Crew Types tab
- **THEN** the center of the box that holds the eight cards is the center of the visible board, within one hundredth of a document unit

#### Scenario: A last row that is not full starts at the first column
- **WHEN** the user presses "Add the whole deck" on the Base Types tab
- **THEN** the board holds five cards, four in the first row and one in the second, the fifth below the first, and the box that holds them is centered on the center of the visible board

#### Scenario: The deck holds the right number of cards
- **WHEN** the user presses "Add the whole deck" on each tab in turn, undoing after each
- **THEN** the board holds 8, 11, 5, 21, 20, 7, 5 and 5 cards in turn

#### Scenario: The deck is added in the order of the catalog
- **WHEN** the user presses "Add the whole deck" on the Crew Types tab
- **THEN** the first card of the grid is the introduction card and the following ones are the cards 001 to 007 in order, row by row

#### Scenario: A French document adds the French deck
- **WHEN** the document is in French and the user presses "Add the whole deck" on the Crew Types tab
- **THEN** the eight cards show the French pictures, and each banner is in French

#### Scenario: The French Role Attributes deck holds 20 cards
- **WHEN** the document is in French and the user presses "Add the whole deck" on the Role Attributes tab
- **THEN** the board holds 20 cards, and the three blank ones show the English pictures

#### Scenario: The deck button ends a text edit
- **WHEN** a Post-it is open for editing and the user presses the Cards button and then "Add the whole deck"
- **THEN** the Post-it keeps its text and the deck is added

#### Scenario: The cards of a deck over a Turf follow it
- **WHEN** a Turf covers the center of the view, the user adds the Time Commitments deck and drags the Turf 100 pixels to the right
- **THEN** the cards whose center lay on the Turf have it as their parent and have moved 100 document units with it

### Requirement: A card is an image with a banner

The system SHALL represent a card as a shape of the kind `card` that holds the identity of one asset of the document (the SHA-256 of the stored bytes of the card picture) and no picture of its own, in the same way and by the same rules as the kind `image` (see "An image is a shape that references an asset" in `image-import`): it carries no text and does not open for text editing, it is hit on its whole surface, moved, selected, deleted, grouped, copied and aligned like any other shape, it is contained by the topmost container under its center (see `shape-lifecycle`) and contains nothing, it casts the shadow of every element, the shadow of its picture and of its banner (see `shape-shadows`), and it rotates like an image, about its centre, its banner turning with its picture (see `rotation`), and it is painted in the free stack of `stacking-order`, like the images, the Post-its, the free texts and the legend: in front of every unFIX element, a new card on top of the free stack. A card SHALL be created with a picture of 200 by 200 document units and, under the picture, a banner strip of 14 units (7 percent of the height of the picture), so that its box is 200 by 214. A card SHALL be resizable with the handles of a shape, with its box keeping the ratio of 200 to 214 (a corner drag follows the diagonal, an edge drag scales about the other axis), with a minimum size of 24 by 25.68 (the height of the ratio at the smallest width), and the picture and the banner SHALL follow the size: the picture takes the top 100 over 107 of the height of the box and the banner the bottom 7 over 107. A card SHALL keep its size when its Base is scaled, as an image does. The picture SHALL be drawn whole with the ratio of the box, by the one function that draws an image (see "An image is a shape that references an asset" in `image-import`). A card is not an unFIX symbol of the diagram: it is not listed in the legend (see `legend`).

#### Scenario: The card shows its picture
- **WHEN** the user adds a card
- **THEN** the board draws the picture of the card file in the top 200 by 200 of the box, and the picture is loaded without an error

#### Scenario: A card has no text
- **WHEN** the user adds a card and double clicks it
- **THEN** no text edit session opens and the card still has no text

#### Scenario: A card can be deleted
- **WHEN** the user adds a card and presses Delete
- **THEN** the card is gone from the document and from the drawing, and nothing is selected

#### Scenario: A card follows the Turf under its center
- **WHEN** a Turf lies at the center of the view, the user adds a card and then drags the Turf 100 pixels to the right
- **THEN** the card has the Turf as its parent and has moved 100 document units with it

#### Scenario: A card dragged off its Turf leaves it
- **WHEN** a card belongs to a Turf and the user drags the card outside every container
- **THEN** the card has no parent, and dragging the Turf no longer moves it

#### Scenario: A card keeps its ratio when it is resized
- **WHEN** the user drags the bottom right corner handle of a default card along its diagonal, 100 pixels to the right and 107 pixels down, at zoom 100 percent
- **THEN** the card is 300 wide and 321 high, within one hundredth of a document unit

#### Scenario: A card has a minimum size
- **WHEN** the user drags the bottom right corner handle of a card far up and left
- **THEN** the card is 24 wide and 25.68 high, within one hundredth of a document unit, with the ratio kept

#### Scenario: A card has no rotation handle and no shadow
- **WHEN** the user selects a card, with the shadows of the document switched on
- **THEN** the card shows a rotation handle outside its bottom-left corner and is drawn with the shadow of every element under its picture and its banner (the scenario keeps its name, which the validator requires; since `image-shadow-rotation` it also rotates and casts the shadow of every element)

#### Scenario: The banner turns with the card
- **WHEN** the user adds a card in English and turns it by 30 degrees with its rotation handle
- **THEN** the picture and the banner strip are drawn in one group that carries the rotation of 30 degrees, the strip is still under the picture in the frame of the card, and its text still lies inside the strip

#### Scenario: A card is painted on top of the free stack
- **WHEN** the user adds a card on a board that holds a Post-it and a Crew bar
- **THEN** the card is after the Crew bar and after the Post-it in the paint order

#### Scenario: A card is painted below the Post-it
- **WHEN** the user adds a card on a board that holds a Post-it and a Crew bar, and sends the card to the back with `[`
- **THEN** the card is after the Crew bar in the paint order and before the Post-it

#### Scenario: A card keeps its size when its Base is scaled
- **WHEN** a card lies on a Base and the user scales the Base with a corner handle
- **THEN** the card keeps its size

#### Scenario: A card is not in the legend
- **WHEN** the board holds a card and a Value Stream Crew and the user presses the Legend button
- **THEN** the legend lists the Value Stream Crew and no row for the card

### Requirement: The banner under a card carries the attribution and cannot be removed

The system SHALL draw under the picture of every card a banner strip, drawn by the application and not part of the picture, on a neutral light strip, with the text "Official unFIX card · © M3K · CC BY-NC-SA" when the document is in English and "Carte officielle unFIX · © M3K · CC BY-NC-SA" when it is in French (see `i18n`), on one line, centered, with the text fitted so that it stays inside the strip at every size of the card. The banner SHALL always be shown: there is no setting, command or gesture that hides it, and no way to edit its text. It SHALL follow the size of the card and the zoom of the board, be drawn at every zoom level, be part of the exports (see "A card is exported with its banner"), and be part of the card for the selection, the move, the copy and the alignment. The text SHALL be written in the language of the window at the time the card is drawn: switching the language of the document SHALL rewrite the banner of every card on the board at once and SHALL change nothing else in the document. The file SHALL hold no banner text (see "A card travels in the file").

#### Scenario: The banner is drawn under the picture
- **WHEN** the user adds a card in English
- **THEN** the card shows a strip under the picture, 14 units high, with the text "Official unFIX card · © M3K · CC BY-NC-SA", and the strip is below the picture and not over it

#### Scenario: The banner is in French in a French document
- **WHEN** the document is in French and the user adds a card
- **THEN** the banner reads "Carte officielle unFIX · © M3K · CC BY-NC-SA"

#### Scenario: Switching the language rewrites the banner
- **WHEN** the board holds a card in an English document and the user switches to French
- **THEN** the banner reads "Carte officielle unFIX · © M3K · CC BY-NC-SA" at once, the card has the same place, size and picture, and the document holds no banner text

#### Scenario: The banner text stays inside the strip
- **WHEN** the user adds a card
- **THEN** the text of the banner lies inside the strip, within its width and its height

#### Scenario: The banner follows a resize
- **WHEN** the user drags the corner handle of a card along its diagonal, 200 pixels to the right and 214 down, at zoom 100 percent
- **THEN** the card is 400 wide and 428 high, the strip is 28 high and is still under the picture, and the text still lies inside the strip

#### Scenario: A small card still shows its banner
- **WHEN** the user resizes a card to its minimum size
- **THEN** the card is 24 by 25.68 and the strip is still drawn under the picture

#### Scenario: The banner cannot be edited or hidden
- **WHEN** the user adds a card, double clicks its banner and looks through the toolbar and the properties of the document for a command that hides it
- **THEN** no text edit session opens, no control hides the banner, and the banner is still drawn

#### Scenario: The banner is drawn at every zoom
- **WHEN** the user adds a card and zooms to 25 percent and to 400 percent
- **THEN** the banner is drawn under the picture at both zooms, at the size of the card

### Requirement: Adding cards is undoable

The system SHALL make every addition of cards one undo step (see `undo-redo`): pressing a thumbnail is one step and pressing "Add the whole deck" is one step, whatever the number of cards of the deck. Undoing a step SHALL remove the cards it added, and SHALL leave the selection, the camera and every other shape as they were before the step; redoing it SHALL bring the same cards back with the same places, sizes, parents and pictures. An undone addition SHALL leave no card asset in a saved file. The redo stack SHALL be cleared by a new addition, as by any new step.

#### Scenario: One click is one undo step
- **WHEN** the user presses a thumbnail three times, closes the dialog and presses the undo shortcut once
- **THEN** the board holds two cards

#### Scenario: Redo brings the card back
- **WHEN** the user adds a card, presses undo and then redo
- **THEN** the board holds the card again with the same place, size and picture

#### Scenario: A deck is one undo step
- **WHEN** the user adds the Crew Types deck and presses the undo shortcut once
- **THEN** the board holds none of the eight cards

#### Scenario: Redo brings the deck back
- **WHEN** the user adds the Crew Types deck, presses undo and then redo
- **THEN** the board holds the eight cards again, in the same grid

#### Scenario: Undo restores the former selection and leaves other shapes alone
- **WHEN** a Crew bar is selected, the user adds a card, closes the dialog and presses undo
- **THEN** the board holds the Crew bar and no card, and the document is as it was before the card

#### Scenario: An undone card leaves no asset in the file
- **WHEN** the user adds a card, presses undo, saves, and reads the archive
- **THEN** the archive holds no `assets/` folder and `document.json` declares no asset

#### Scenario: A new addition clears the redo stack
- **WHEN** the user adds a card, presses undo, adds another card and presses redo
- **THEN** the board holds one card

### Requirement: A card is copied, saved and opened like an image

The system SHALL keep the kind and the asset of a card when it is copied, cut, pasted or duplicated (see `clipboard`): the new shape is a `card` that names the same asset, has the size of the copied one, shows its banner and adds no second asset to the document; a pasted card SHALL take its parent by the rules of "Pasting shapes" in `clipboard`. A card pasted into a window whose document lacks its asset SHALL be dropped silently, by the rule of "Copy, paste and duplicate keep the image" in `image-import`. A card SHALL be saved and opened as an image is (see `document-file`): its picture is an ordinary asset of the archive, shown again when the file is opened.

#### Scenario: Pasting a card in the same document
- **WHEN** the user adds a card, copies it and pastes it
- **THEN** the document holds two cards and one asset, and the new card is a card with the banner and the size of the first

#### Scenario: Duplicating a card
- **WHEN** the user adds a card and presses the duplicate shortcut
- **THEN** the document holds two cards and one asset, and the duplicate is the only selected shape

#### Scenario: A card is pasted into another window without its asset
- **WHEN** the user adds a card, copies it and pastes it into another window whose document has no such asset
- **THEN** no shape is added in the other window, and its selection and history are unchanged

#### Scenario: A card survives a save and an open
- **WHEN** the user adds a card, moves it, saves, and opens the file in a new window
- **THEN** the new window shows one card at the same place with the same size, its picture is displayed with its banner, and the archive holds the picture as an asset under `assets/`

#### Scenario: A deck survives a save and an open
- **WHEN** the user adds the Crew Types deck, saves and opens the file in a new window
- **THEN** the new window shows the eight cards at the same places with their pictures and banners, and the archive holds one asset per distinct picture

#### Scenario: A card opened in the other language keeps its picture and speaks the language of the window
- **WHEN** the user adds a card in an English document, switches the document to French, saves and opens the file in a new window
- **THEN** the card shows the English picture and its banner in French

### Requirement: A card is exported with its banner

The system SHALL export a card (see `export`) as a shape of the document: drawn by the one function that draws an image, at its place, with its size and in its place in the paint order, with the picture of its asset embedded as a `data:` address as for an image (see "An image is exported with its picture embedded" in `image-import`), and with its banner under the picture, the banner being drawn by the same function, with the text of the language of the document. An SVG file SHALL hold the rectangle of the strip and its text; a PNG file SHALL show the strip under the picture. The export SHALL NOT change the card, the asset, the document or the file.

#### Scenario: The SVG holds the card and its banner
- **WHEN** the user adds a card in English and exports an SVG
- **THEN** the file holds one `image` element at the place of the card whose `href` is a `data:image/png;base64,` address, and below it a strip with the text "Official unFIX card · © M3K · CC BY-NC-SA"

#### Scenario: The banner is exported in French in a French document
- **WHEN** the document is in French, the user adds a card and exports an SVG
- **THEN** the strip of the file holds the text "Carte officielle unFIX · © M3K · CC BY-NC-SA"

#### Scenario: The banner follows the size in the export
- **WHEN** the user adds a card, doubles its width and exports an SVG
- **THEN** the strip of the file is 28 units high under a picture 400 by 400

#### Scenario: The PNG shows the banner
- **WHEN** the user adds a card on an empty board and exports a PNG
- **THEN** the pixels under the picture, at the place of the strip, are the color of the strip and not the color of the background

#### Scenario: The export of a card is in the paint order
- **WHEN** the board holds a Crew bar and a Post-it, the user adds a card (which is painted after the Crew bar and before the Post-it) and exports an SVG
- **THEN** the card appears in the file after the Crew bar and before the Post-it

### Requirement: The catalog lists the decks and the cards

The system SHALL list the official cards in one data module, the catalog, whose entries are derived from `unfix/cartes/README.md`: eight decks in the order Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options and Time Commitments; for each deck its English and French names; for each card its number (none for the introduction card of a deck), its deck, its file name, whether an English and a French file exist, and its English and French titles. The catalog SHALL hold 82 cards in English and 79 in French (the three blank Role Attributes cards have no French file). Every file that the catalog claims for a language SHALL exist under `assets/cards/<language>/<deck>/` with that file name, and every PNG file under `assets/cards/` SHALL be listed by the catalog, so that a card added to or removed from one side and not the other is caught by a test. The module SHALL be the one source of the dialog, the gateway and the tests. The Dutch Base Types cards and the card backs of `unfix/cartes/` SHALL NOT be in `assets/cards/` and SHALL NOT be in the catalog.

#### Scenario: The catalog holds the eight decks
- **WHEN** the catalog is read
- **THEN** it holds eight decks in the order Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options and Time Commitments, each with a name in English and in French

#### Scenario: The catalog holds 82 English and 79 French cards
- **WHEN** the catalog is read
- **THEN** 82 cards have an English file and 79 have a French file, the 8 introduction cards included, and the three cards without a French file are the blank cards of the Role Attributes deck

#### Scenario: Every claimed file exists
- **WHEN** the files of `assets/cards/` are compared with the catalog
- **THEN** every English and French file that a card claims exists under `assets/cards/en/<deck>/` and `assets/cards/fr/<deck>/`

#### Scenario: Every file is in the catalog
- **WHEN** the files of `assets/cards/` are compared with the catalog
- **THEN** every PNG file under `assets/cards/` belongs to a card of the catalog for its language, and `assets/cards/` holds no other PNG, no Dutch card and no card back

#### Scenario: The files are the official ones
- **WHEN** the files of `assets/cards/en/` and `assets/cards/fr/` are compared with those of `unfix/cartes/en/` and `unfix/cartes/fr/`
- **THEN** every file of `assets/cards/` is identical, byte for byte, to the file of `unfix/cartes/` with the same path, or, when a lossless optimizer was run, decodes to the same pixels

#### Scenario: Every card has titles and a number
- **WHEN** the catalog is read
- **THEN** every card has a title in both languages, the numbers of the cards that have one are unique across the catalog, and the introduction card of each deck has none

### Requirement: The card files are loaded on demand and shipped with the application

The system SHALL keep the card pictures out of the page bundle: the page SHALL request no card file, and SHALL load no module that lists them, until the cards dialog is first opened, and SHALL then request only the files that it shows or adds. The files SHALL be read from the application's own origin, with no network access and no change of the content security policy (see `desktop-packaging`). The system SHALL ship the files of `assets/cards/` in the production build, so that the web build and the desktop app show and add every card of both languages. The origin, the author, the license and the attribution of the cards SHALL be written in `assets/README.md`.

#### Scenario: The page requests no card before the dialog opens
- **WHEN** the board is opened and used (a shape is created, selected and moved) without opening the cards dialog
- **THEN** the page has requested no file under `assets/cards/` and none of the hashed card files of the build

#### Scenario: Adding a card requests only that card
- **WHEN** the user opens the dialog and presses one thumbnail
- **THEN** the files requested are the thumbnails of the selected tab and the file of that card, and no file of another deck

#### Scenario: The production build holds every card
- **WHEN** the production build is made
- **THEN** its output holds 161 card files, 82 English and 79 French, and the first chunk of the page holds none of them

#### Scenario: Every card of the build can be added
- **WHEN** the user adds, one deck after the other, the eight decks in English and in French in the production build
- **THEN** every card is added with its picture loaded without an error

### Requirement: A card that cannot be read adds nothing

The system SHALL add nothing when the file of a card, or of one card of a deck, cannot be read or is refused by the same checks as an imported image: no shape, no asset, no undo step, the selection and the camera as they were. It SHALL tell the user, in the dialog, in the language of the interface, that the card could not be loaded. The message SHALL go away when a card or a deck is added with success or when the dialog is closed. A failed addition SHALL NOT close the dialog.

#### Scenario: An unreadable card adds nothing
- **WHEN** the request for the file of a card fails and the user presses its thumbnail
- **THEN** no shape is added, the history holds no new step, and the dialog says that the card could not be loaded

#### Scenario: An unreadable card stops the whole deck
- **WHEN** the request for one card of the Crew Types deck fails and the user presses "Add the whole deck"
- **THEN** none of the eight cards is added, the history holds no new step, and the dialog says that the card could not be loaded

#### Scenario: The message goes away
- **WHEN** the message of an unreadable card is shown and the user adds another card with success
- **THEN** the message is no longer shown

#### Scenario: The message is written in the language of the interface
- **WHEN** the interface is in French and the request for a card fails
- **THEN** the message is written in French

### Requirement: The cards dialog is docked and leaves the board usable

The system SHALL show the cards dialog as a non-modal dialog, named like the button in the language of the interface, with a close button named "Close" and "Fermer". It SHALL NOT make the board inert and SHALL NOT trap the focus. While it is open, the board SHALL keep its pointer, its keys, its clipboard events and its history exactly as when it is closed, so that the user can move, select, resize, rotate, delete, copy, cut and paste, duplicate, undo and redo, nudge with the arrow keys, pan and zoom, and so move each card as it is added. With the focus on a thumbnail, the deck button or the close button of the dialog, the keys of the board SHALL still act on the board, the arrow keys and Cmd/Ctrl+A included (these controls use neither); with the focus on a tab, the left and right arrows, Home and End SHALL stay the tab list's (see "The cards dialog holds one tab per deck"), and Enter and Space on any button of the dialog SHALL press it. The dialog SHALL stay open until it is closed by its close button, by a second press on the Cards button (see "The Cards button opens the cards dialog"), by Escape when the focus is inside the dialog, by the opening of another dialog (Help, Properties or Export), or by the opening of the Presentation panel (see `presentation`), which is docked on the same edge, and by nothing else: adding a card or a deck, a press on the board and an Escape pressed with the focus on the board SHALL NOT close it. Escape with the focus on the board SHALL keep its role on the board (it cancels a running gesture, see `board-interaction`) and SHALL NOT close the dialog; Escape with the focus inside the dialog SHALL close it and SHALL change nothing else. Closing it by its close button or by Escape SHALL put the focus back on the Cards button. The Tab key SHALL move through the controls of the dialog in their order and SHALL leave the dialog after the last one, and Shift and Tab before the first, like any other panel. Opening another dialog SHALL close this one first, so that one dialog is open at a time and the Help dialog and the cards dialog are never open together; opening the Presentation panel SHALL close it as well, and opening the cards dialog SHALL close the Presentation panel, so that the two are never open together; the buttons and the keys that open Help, Properties and Export SHALL work while the cards dialog is open. The dialog SHALL NOT cover the center of the visible board and SHALL NOT dim it, so that the user sees each card arrive: it is docked to the right edge of the window and is at most 40 percent of the window wide. A modal dialog of the page (Help, Properties, Export) SHALL still silence the board while it is open, as before. Opening and closing the dialog SHALL add no undo step. Only one cards dialog SHALL exist at a time.

#### Scenario: Escape in the dialog closes it
- **WHEN** a Crew bar is selected, the cards dialog is open, the focus is on one of its controls and the user presses Escape
- **THEN** the dialog is closed, the focus is on the Cards button, the Crew bar is still selected, and the document and the history are unchanged

#### Scenario: Escape on the board keeps its role and leaves the dialog open
- **WHEN** the cards dialog is open, the user drags a Crew bar and presses Escape before releasing the pointer, and then presses Escape again with nothing running
- **THEN** the first Escape canceled the drag (the Crew bar is back where it was), and the dialog is still open after both

#### Scenario: The close button closes the dialog
- **WHEN** the cards dialog is open and the user presses its close button
- **THEN** the dialog is closed and the focus is on the Cards button

#### Scenario: Adding a card does not close the dialog
- **WHEN** the cards dialog is open and the user adds a card
- **THEN** the dialog is still open and the board holds that card

#### Scenario: A card can be dragged while the dialog is open
- **WHEN** the user opens the dialog, adds a card and drags the card on the board 100 pixels to the right at zoom 100 percent
- **THEN** the card has moved 100 document units to the right, it is the only selected shape, the dialog is still open, and one undo step moved it

#### Scenario: A press on the board reaches it while the dialog is open
- **WHEN** the cards dialog is open, a Crew bar is selected and the user presses the empty board
- **THEN** nothing is selected, the dialog is still open and no shape was created

#### Scenario: A shape can be selected while the dialog is open
- **WHEN** the cards dialog is open and the user presses a Crew bar of the board
- **THEN** the Crew bar is the only selected shape and the dialog is still open

#### Scenario: The keyboard of the board works while the dialog is open
- **WHEN** a Crew bar is selected, the cards dialog is open, the focus is on the board, and the user presses Delete and then the undo shortcut
- **THEN** the Crew bar was deleted and is back, the history holds the one step of the deletion to redo, and the dialog is still open

#### Scenario: A card just added can be undone with the focus in the dialog
- **WHEN** the user opens the dialog, presses a thumbnail so that the focus is on it, and presses the undo shortcut and then the redo shortcut
- **THEN** the card is removed and then brought back at the same place, and the dialog is still open

#### Scenario: A card just added can be deleted with the focus in the dialog
- **WHEN** the user opens the dialog, presses a thumbnail so that the focus is on it, and presses Delete
- **THEN** the card is removed from the document and nothing is selected, one undo step is added, and the dialog is still open

#### Scenario: The arrows nudge the selection with the focus on a thumbnail
- **WHEN** the user opens the dialog, presses a thumbnail so that the card is selected and the focus is on the thumbnail, and presses the right arrow key
- **THEN** the card has moved by the step of an arrow key (see `board-interaction`), the dialog is still open and the tab selected has not changed

#### Scenario: The arrows of a tab stay the tab's
- **WHEN** a Crew bar is selected, the cards dialog is open, the focus is on the Crew Types tab and the user presses the right arrow key
- **THEN** the Forum Types tab is selected and the Crew bar has not moved

#### Scenario: Copy and paste work while the dialog is open
- **WHEN** the cards dialog is open and a card is selected, and the user copies and pastes
- **THEN** the document holds two cards and one asset, the pasted card is selected and the dialog is still open

#### Scenario: The board can be panned and zoomed while the dialog is open
- **WHEN** the cards dialog is open and the user pans the board with the wheel and zooms with the wheel and the accelerator key
- **THEN** the camera has changed accordingly and the dialog is still open

#### Scenario: A shape can be resized and rotated while the dialog is open
- **WHEN** the cards dialog is open, a Crew bar is selected and the user drags one of its resize handles, and then a Post-it is selected and the user drags its rotation handle (a Crew bar has none)
- **THEN** the Crew bar is resized and the Post-it is rotated, each as one undo step, and the dialog is still open

#### Scenario: Tab is not trapped
- **WHEN** the cards dialog is open and the user presses Tab until the last control of the dialog has the focus and then Tab again
- **THEN** the focus is on an element that is not inside the dialog, and the dialog is still open

#### Scenario: Another dialog replaces the cards dialog
- **WHEN** the board holds a Crew bar, the cards dialog is open and the user presses the Export button
- **THEN** the Export dialog is open and the cards dialog is closed, and the same holds for the Help button

#### Scenario: A modal dialog still silences the board
- **WHEN** a Crew bar is selected and the user opens the cards dialog, then the Export dialog, and presses Delete
- **THEN** the Crew bar is still there

#### Scenario: The dialog leaves the center of the board visible
- **WHEN** the window is 1280 by 800 pixels and the cards dialog is open
- **THEN** the dialog is at most 512 pixels wide, it does not contain the center of the visible board, and the board behind it is not dimmed

#### Scenario: Opening and closing add no undo step
- **WHEN** the user opens the cards dialog, presses two of its tabs and closes it, and then presses the undo shortcut
- **THEN** the document and the history are as they were before the dialog was opened

#### Scenario: The Presentation panel replaces the cards dialog
- **WHEN** the cards dialog is open and the user presses the Presentation button of the top bar
- **THEN** the Presentation panel is shown, the cards dialog is closed, and the document and the history are unchanged
