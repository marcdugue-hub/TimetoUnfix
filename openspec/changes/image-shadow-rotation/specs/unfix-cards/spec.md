## MODIFIED Requirements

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
