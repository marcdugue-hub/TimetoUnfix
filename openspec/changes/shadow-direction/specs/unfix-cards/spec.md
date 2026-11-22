## ADDED Requirements

### Requirement: A card is an image of an asset with a banner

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

#### Scenario: A card has a rotation handle and casts the shadow
- **WHEN** the user selects a card, with the shadows of the document switched on
- **THEN** the card shows a rotation handle outside its bottom-left corner and is drawn with the shadow of every element under its picture and its banner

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

## MODIFIED Requirements

### Requirement: A click on a card puts it on the board

The system SHALL add to the board, when the user presses the thumbnail of a card, one shape of the kind `card` (see "A card is an image of an asset with a banner") showing that card in the language of the document, at the center of the visible board at every camera position and zoom level, and SHALL select that card and nothing else. The next cards added after it SHALL be cascaded: while a card already has its center on the place of the new one, the new one SHALL be placed 24 document units to the right and 24 below that place, so that three presses on the same thumbnail, or on three thumbnails, give three cards 24 units apart. A card the user moved away SHALL leave its place free. The card SHALL be created at the default size of its kind, on top of the shapes it overlaps in the paint order of the images (see `shape-definitions`), and SHALL take as its parent the topmost container under its center, as any created shape does (see `shape-lifecycle`). The picture of the card SHALL be stored as an asset of the document, by the same pipeline as an imported image (see `image-import`): a card added twice is two shapes and one asset. The press SHALL be one undo step (see `undo-redo`). A press SHALL end an open text edit session as any other command does. The press SHALL NOT change the camera.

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

## REMOVED Requirements

### Requirement: A card is an image with a banner

**Reason**: Replaced by "A card is an image of an asset with a banner" (change `shadow-direction`, issue #176): the scenario "A card has no rotation handle and no shadow" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
