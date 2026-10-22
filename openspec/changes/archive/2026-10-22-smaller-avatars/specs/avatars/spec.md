# Spec Delta

## MODIFIED Requirements

### Requirement: An avatar is a member shape with a smiley

The system SHALL offer one kind of shape, the avatar, which stands for one person. It SHALL be created at 20 by 20 document units, with the face "grinning-face", the role Member and no name, when the user arms its tile and clicks the canvas (the same gesture as every other kind: see `shape-lifecycle`). It SHALL be a member of a Base: it belongs to the Base whose outline contains its center at creation, or to none, and it moves with its Base. It SHALL be drawn in front of the Crews and behind the Post-it (see `unfix-shapes`). The avatar SHALL keep that size for good: the size it was created at, or the size written in the file it was read from. It cannot be resized, no resize handle is shown when it is selected, and no gesture, change of face, role or name, undo, redo, save or open changes its size. A size read from a file SHALL be kept as written: there is no migration and no change of the file format. The size, the face and the role are editor choices where `unfix/` is silent (no size is established, "Not established" in `unfix/02-lire-le-schema.md`).

#### Scenario: A click creates a default avatar
- **WHEN** the user presses the avatar tile and clicks the empty canvas
- **THEN** one avatar is created, 20 by 20, centered on the click, with the face "grinning-face", the role Member and no text, it is the only selected shape, and no tile is pressed

#### Scenario: An avatar created on a Base belongs to it
- **WHEN** the user creates an avatar with its center inside a Base
- **THEN** the avatar is a member of that Base and moves when the Base is dragged

#### Scenario: An avatar is drawn in front of a Crew
- **WHEN** a document holds a Capability Crew and the user creates an avatar over it
- **THEN** the avatar is after the Crew in the paint order, and a click on the avatar selects the avatar

#### Scenario: An avatar is drawn behind a post-it
- **WHEN** a document holds an avatar and the user creates a Post-it over it
- **THEN** the post-it is after the avatar in the paint order

#### Scenario: An avatar can be moved
- **WHEN** the user drags an avatar from one place of its Base to another
- **THEN** the avatar follows the pointer, and drops where the pointer is released

#### Scenario: An avatar shows no resize handle
- **WHEN** the user selects an avatar
- **THEN** no resize handle is shown around it, and the pointer over its edge shows no resize cursor

#### Scenario: An avatar cannot be resized by a drag on its edge
- **WHEN** the user presses on the edge of a selected avatar and drags away from its center
- **THEN** the avatar moves with the pointer and is still 20 by 20

#### Scenario: Nothing changes the size
- **WHEN** the user changes the face, the role and the name of an avatar, saves, opens the file, undoes and redoes
- **THEN** the avatar is 20 by 20 at every step

#### Scenario: An avatar read from a file keeps its size
- **WHEN** a document written before this change holds a 40 by 40 avatar and the user selects it, drags its edge, changes its face, its role and its name, undoes, redoes, saves and opens the file
- **THEN** the avatar is still 40 by 40 at every step, and the file still writes 40 by 40

### Requirement: An avatar has an optional name under its disc

The system SHALL let the user write a name for an avatar, as plain text on one line, shown under the disc, centered (P5). An avatar SHALL have no name until the user first writes one: an avatar never named holds no text and draws nothing under its disc. The name field SHALL open when the user presses the Name button, when the user double clicks the avatar or its name, and when the user presses Enter while the avatar is the only selected shape. While it is open, the field SHALL be under the disc where the name is shown, the caret at the end of the name, no formatting toolbar and no avatar toolbar SHALL be shown, and the keyboard and the pointer belong to the field as for any text (see `post-it`). Enter SHALL leave the edit mode and keep the name (the name has one line: a line feed typed or pasted SHALL become a space). Escape, or a press outside, SHALL leave it and keep the name, as for any text (see `post-it`). A name left empty, or emptied, SHALL leave the avatar with no text and nothing drawn under it. The name SHALL be kept as written, with no format: characters such as `*`, `#` or `[` typed in it SHALL be shown as typed. The name SHALL be drawn at a size of 8 document units, in black, in a field of 96 units wide and one line high centered under the disc, and cut at the edge of that field when it does not fit; the size of the avatar SHALL NOT change with its name. While the name exists, the box of its letters is clickable (see "An avatar is drawn as a smiley on a disc"): a press on it SHALL select the avatar, a drag from it SHALL move the avatar, and a double click on it SHALL open the field; once the name is emptied, nothing under the disc is clickable. Leaving the edit mode with a name equal to the one the avatar had SHALL add no undo step.

#### Scenario: The Name button opens the field
- **WHEN** the user selects an avatar and presses the Name button
- **THEN** the name field is open under the avatar, with the caret in it, and the avatar toolbar is hidden

#### Scenario: A double click opens the field
- **WHEN** the user double clicks an avatar
- **THEN** the name field is open and the avatar is the only selected shape

#### Scenario: A double click on the name opens the field
- **WHEN** an avatar has the name "Alice" and the user double clicks on the name
- **THEN** the name field is open with "Alice" in it and the avatar is the only selected shape

#### Scenario: Enter opens the field of the selected avatar
- **WHEN** an avatar is the only selected shape and the user presses Enter
- **THEN** the name field is open

#### Scenario: An avatar never named draws nothing under it
- **WHEN** the user creates an avatar and does not write a name
- **THEN** the avatar has no text and nothing is drawn under its disc

#### Scenario: Opening and leaving the field does not create a name
- **WHEN** the user presses the Name button and then presses Escape with nothing typed
- **THEN** the avatar still has no text, nothing is drawn under its disc and no undo step was added

#### Scenario: A written name is drawn under the disc
- **WHEN** the user presses the Name button, types "Alice" and presses Enter
- **THEN** "Alice" is drawn centered under the disc at font size 8, the avatar holds the text "Alice" and it is still selected with its toolbar shown

#### Scenario: A name read from a file is drawn at 8
- **WHEN** a document written before this change holds a 40 by 40 avatar with the name "Alice" and the user opens it
- **THEN** "Alice" is drawn under the disc at font size 8 and the avatar is still 40 by 40

#### Scenario: Enter ends the name
- **WHEN** the user types "Alice" in the field and presses Enter
- **THEN** the field is closed and the name has one line

#### Scenario: A pasted line break becomes a space
- **WHEN** the user pastes the two lines "Alice" and "Martin" in the field and presses Enter
- **THEN** the name is "Alice Martin"

#### Scenario: Escape keeps the name
- **WHEN** the user types "Alice" in the field and presses Escape
- **THEN** the field is closed, the avatar holds the text "Alice" and it is still the only selected shape

#### Scenario: A click on the canvas keeps the name
- **WHEN** the user types "Alice" in the field and clicks the empty canvas
- **THEN** the field is closed, the avatar holds the text "Alice" and nothing is selected

#### Scenario: Emptying the name removes it
- **WHEN** an avatar has the name "Alice", the user opens the field, deletes all the text and presses Enter
- **THEN** the avatar holds no text and nothing is drawn under its disc

#### Scenario: Characters of the format stay as typed
- **WHEN** the user types `*a* # [b](c)` as the name and presses Enter
- **THEN** the name shows exactly `*a* # [b](c)` with no formatting, and the same after the document is saved and opened

#### Scenario: No formatting toolbar for a name
- **WHEN** the name field is open
- **THEN** the text formatting toolbar is not shown, and the formatting shortcuts (bold, italic, headings) do not change the name

#### Scenario: A long name is cut, not wrapped
- **WHEN** an avatar has a name of 80 letters
- **THEN** the name is drawn on one line, cut at the edge of its field, and the avatar keeps its size

#### Scenario: The name moves with the avatar
- **WHEN** an avatar has the name "Alice" and the user drags it
- **THEN** the name stays centered under the disc during the drag and after the drop

#### Scenario: A drag from the name moves the avatar
- **WHEN** an avatar has the name "Alice" and the user presses on the name and drags 60 pixels to the right
- **THEN** the avatar and its name have moved 60 pixels to the right together, and the avatar is 40 by 40

#### Scenario: An emptied name is no longer clickable
- **WHEN** an avatar had the name "Alice", the user emptied it, and clicks the empty canvas just under the disc
- **THEN** the avatar is not selected

#### Scenario: Leaving with the same name adds no step
- **WHEN** the user creates an avatar, writes the name "Alice", opens the field again, leaves it with Escape with no change, and presses undo once
- **THEN** the avatar holds no text: the undo reverted the writing of the name, not a second step
