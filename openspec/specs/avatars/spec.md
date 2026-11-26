# avatars Specification

## Purpose

Defines the avatar: the round shape that stands for one person in a Crew or a Forum, with a smiley on a disc whose look carries the role, an optional name under it, and the small toolbar that changes its face, its role and its name or deletes it. It follows the people rules of the visual norm (P1, P2, P5 in `unfix/02-lire-le-schema.md`; H1, H2 in `unfix/17-regles-implicites.md`).

## Requirements

### Requirement: An avatar is a member shape with a smiley

The system SHALL offer four kinds of avatar, one per tile of the Avatar group, which all stand for one person and share one behaviour: they are avatars, not four different shapes. Each kind SHALL be created at 20 by 20 document units, with the default face and the default role of its kind and no name, when the user arms its tile and clicks the canvas (the same gesture as every other kind: see `shape-lifecycle`). The first two kinds SHALL be Members with the faces "grinning-face" and "slightly-smiling-face"; the third, the Robot avatar, SHALL be a Member with the first robot face, "robot-01"; the fourth SHALL be a Lead with the face "smiling-face-with-smiling-eyes". The avatar toolbar SHALL change the face and the role of any of them afterwards (see "The role is Member or Lead"). Every avatar kind SHALL be a contained shape: it belongs to the topmost container drawn below it whose outline contains its center at creation — a Base, a Turf, a Crew or a Forum (see "Membership of a created shape" in `shape-lifecycle`) — or to none, and it moves with its parent and changes parent at the drop of a move. It SHALL be drawn in front of the Crews and behind the Post-it (see `unfix-shapes`). Every avatar SHALL keep the size it was created at, or the size written in the file it was read from, for good. It cannot be resized, no resize handle is shown when it is selected, and no gesture, change of face, role or name, undo, redo, save or open changes its size. A size read from a file SHALL be kept as written: there is no migration and no change of the file format. The size, the face, the role and the choice of four tiles, one of them for the robot, are editor choices where `unfix/` is silent (no size is established, "Not established" in `unfix/02-lire-le-schema.md`; the role is read from the disc, P2 in `unfix/02-lire-le-schema.md`).

#### Scenario: A click creates a default avatar
- **WHEN** the user presses the first avatar tile and clicks the empty canvas
- **THEN** one avatar is created, 20 by 20, centered on the click, with the face "grinning-face", the role Member and no text, it is the only selected shape, and no tile is pressed

#### Scenario: The four avatar tiles create their face and role
- **WHEN** the user presses each of the four avatar tiles in turn and clicks the empty canvas
- **THEN** the four avatars hold the faces "grinning-face", "slightly-smiling-face", "robot-01" and "smiling-face-with-smiling-eyes", the first three are Members and the fourth is a Lead

#### Scenario: The Lead avatar tile creates a Lead avatar
- **WHEN** the user presses the Lead avatar tile and clicks the empty canvas
- **THEN** the avatar is drawn with the light grey disc and the double ring, and its Role button is pressed

#### Scenario: An avatar created on a Base belongs to it
- **WHEN** the user creates an avatar with its center inside a Base
- **THEN** the avatar is a member of that Base and moves when the Base is dragged

#### Scenario: An avatar created on a Crew is contained by the Crew
- **WHEN** the user creates a Base, a Crew bar inside it, and an avatar whose center lies on the Crew bar
- **THEN** the avatar has the Crew bar as its parent

#### Scenario: An avatar follows its Crew
- **WHEN** a Crew bar holds two avatars and the user drags the Crew bar
- **THEN** both avatars move by the same offset as the Crew bar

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

#### Scenario: An avatar of an older file keeps its kind, face and role
- **WHEN** a document written before this change holds an avatar of the kind `avatar` with the face "alien" and the role Member, and the user opens it
- **THEN** the avatar is drawn as a Member with the "alien" face and keeps the kind `avatar`, the face and the role in the document

#### Scenario: The robot tile creates a robot avatar
- **WHEN** the user presses the third avatar tile and clicks the empty canvas
- **THEN** one avatar is created, 20 by 20, centered on the click, with the face "robot-01", the role Member and no text, and it is the only selected shape

#### Scenario: A robot avatar behaves like any avatar
- **WHEN** the user creates a robot avatar inside a Base, gives it the name "Bot", drags it to another place of the Base, makes it a Lead with the Role button, and deletes it from its toolbar
- **THEN** each step works as for a smiley avatar: the name is shown under the disc, the avatar follows the pointer and keeps its Base, the disc becomes grey with the double ring, the avatar is removed, and it is 20 by 20 at every step

#### Scenario: A file written before this change keeps its Smiling avatar
- **WHEN** a document written before this change holds an avatar of the kind `avatarSmiling` with the face "smiling-face" and the user opens it, selects the avatar, changes its face and saves
- **THEN** the avatar is drawn as a Member with the "smiling-face" smiley, it keeps the kind `avatarSmiling`, its toolbar works as for any avatar, and no avatar tile of the palette creates that kind

### Requirement: An avatar is drawn as a smiley on a disc

The system SHALL draw an avatar as a round disc with its face centered on it. A Member avatar SHALL have a white disc with no outline (`#ffffff`, P1). A Lead avatar SHALL have a light grey disc (`#d8d8d8`) with a double ring: two black circles, one on the edge of the disc and one inside it (P2). The face SHALL be drawn from the Fluent Emoji Flat set (`assets/avatars/smyley/flat/`) or from the robot set (`assets/avatars/robots/`), see `assets/README.md`, at about 70 % of the diameter of the disc: a smiley and a robot are drawn the same way, on the same disc, at the same size. The robot set holds 12 robots, "robot-01" to "robot-12", each drawn to read at that size in a 20 by 20 avatar at the default zoom. A face that neither set holds (a file written by another version) SHALL be drawn as the default face, and the document SHALL keep the name it holds. The role is carried by the disc and not by the face (H2): changing the face SHALL NOT change the disc. The name of an avatar is not part of the disc: the shape, its outline when selected and its footprint in its Base are the disc alone. While the avatar has a name, the box of the name as it is drawn (the space its letters take: their width, cut at the edge of the name field if the name is longer, and the height of the line, with nothing around) is part of its hit area: a press on it acts as a press on the disc. The page SHALL report that box to the system after the name is written, emptied, undone, redone or read from a file, in document units so that the box does not depend on the zoom; until it has been reported, a named avatar is hit on its disc only. An avatar with no name is hit on its disc only, and no invisible area around the name is clickable.

#### Scenario: A Member avatar has a white disc
- **WHEN** a Member avatar with the face "grinning-face" is shown
- **THEN** its disc is filled with `#ffffff`, it has no ring, and the smiley is drawn on it

#### Scenario: A Lead avatar has a grey disc and a double ring
- **WHEN** a Lead avatar is shown
- **THEN** its disc is filled with `#d8d8d8` and two black rings are drawn on it, one on the edge and one inside

#### Scenario: The face does not change the disc
- **WHEN** the user changes the face of a Lead avatar
- **THEN** the disc stays grey with its double ring

#### Scenario: An unknown face is drawn as the default face
- **WHEN** a document is opened whose avatar holds the face "no-such-face"
- **THEN** the avatar shows the default smiley, and after saving the file the avatar still holds "no-such-face"

#### Scenario: An avatar with no name is hit on its disc only
- **WHEN** an avatar has no name and the user clicks the empty canvas just under the disc
- **THEN** the avatar is not selected

#### Scenario: A named avatar is hit on its name
- **WHEN** an avatar has the name "Alice" and the user clicks on the name, under the disc
- **THEN** the avatar is the only selected shape and its toolbar is shown

#### Scenario: A click beside a short name does not select
- **WHEN** an avatar has the name "Al" and the user clicks the empty canvas under the disc, 30 document units to the right of the middle of the name
- **THEN** the avatar is not selected

#### Scenario: The clickable box follows a longer name
- **WHEN** an avatar has the name "Al", the user changes it to "Alexandra Martin", and clicks 30 document units to the right of the middle of the name
- **THEN** the avatar is the only selected shape

#### Scenario: A name read from a file is clickable
- **WHEN** a document whose avatar has the name "Alice" is opened and the user clicks on the name
- **THEN** the avatar is the only selected shape

#### Scenario: A name given back by undo is clickable
- **WHEN** an avatar has the name "Alice", the user empties the name, presses undo once, and clicks on the name
- **THEN** the avatar is the only selected shape

#### Scenario: The clickable box does not depend on the zoom
- **WHEN** an avatar has the name "Al", the camera is zoomed to 2, and the user clicks beside the name, then on the name
- **THEN** the click beside the name does not select the avatar and the click on the name does

#### Scenario: The outline stays the disc
- **WHEN** an avatar has the name "Alice" and is selected
- **THEN** its selection outline is the 40 by 40 disc and does not include the name

#### Scenario: A robot is drawn like a smiley
- **WHEN** a Member avatar with the face "robot-01" is shown
- **THEN** its disc is filled with `#ffffff`, it has no ring, and the "robot-01" drawing is centered on it at the same size as a smiley

#### Scenario: A robot on a Lead disc
- **WHEN** the user makes a robot avatar a Lead
- **THEN** its disc is grey with the double ring, and the robot is drawn on it

#### Scenario: Every robot of the set is drawn
- **WHEN** each of the 12 robot faces is given in turn to an avatar
- **THEN** each avatar shows a drawing, no avatar falls back to the default face, and the 12 drawings are different from one another

### Requirement: Selecting one avatar shows its toolbar

The system SHALL show the avatar toolbar when exactly one avatar is selected, no gesture is running and its name is not open for editing: above the avatar, or below it when there is no room above, kept inside the board, in screen pixels so that its size does not follow the zoom, and following the avatar when the camera moves. It SHALL hold six buttons and one control, in this order: the four icon buttons Face, Role, Name and Delete, then a divider, the Font and the Text color sub-menus of `text-style` and the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style`; each of the four icon buttons SHALL have an accessible name and a tooltip in the language of the interface and no visible word, and the two sub-menus SHALL be those of the shape toolbars. The face grid SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, so that opening it SHALL NOT change the size or the place of the toolbar. It SHALL hold, after them and with a divider, the reset button of `text-box` when the avatar carries a text box, and SHALL NOT show that button otherwise. It SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is another kind. A press on one of its buttons SHALL NOT change the selection, and SHALL NOT start a drag or a click on the board. The toolbar SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks an avatar
- **THEN** a toolbar with the buttons Face, Role, Name and Delete, then the font and the text color sub-menus and the text size control, is shown above the avatar

#### Scenario: The face grid opens in a palette
- **WHEN** an avatar is selected, the user notes the box of its toolbar, and presses the Face button
- **THEN** the face palette is shown above the avatar toolbar, and the toolbar has the same box as before

#### Scenario: The toolbar goes under the avatar when there is no room
- **WHEN** an avatar lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the avatar, inside the board

#### Scenario: The toolbar has no visible text
- **WHEN** the avatar toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar holds the font and the text color
- **WHEN** an avatar is selected and the user presses the font button of its toolbar, then the text color button
- **THEN** the font palette is open, then the text color palette is open

#### Scenario: The toolbar holds the text size control
- **WHEN** an avatar named "Alice" is selected
- **THEN** its toolbar holds the text size control right after the text color button, its field is empty and its placeholder is 8

#### Scenario: The toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar
- **THEN** no avatar toolbar is shown

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects an avatar and a Crew bar together
- **THEN** no avatar toolbar is shown

#### Scenario: The toolbar hides while the avatar is dragged
- **WHEN** the user presses an avatar and drags it
- **THEN** no avatar toolbar is shown during the drag, and it is shown again above the avatar after the drop

#### Scenario: The toolbar follows the camera
- **WHEN** an avatar is selected and the user pans the camera
- **THEN** the toolbar stays above the avatar

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** an avatar is selected and the user presses the Role button
- **THEN** the avatar is still the only selected shape

#### Scenario: The toolbar works with the keyboard
- **WHEN** an avatar is selected and the user presses Tab until the Role button has the focus, then presses Enter
- **THEN** the role of the avatar changes

### Requirement: The face is chosen in a grid with a People tab and an AI tab

The system SHALL open, when the user presses the Face button, the face palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, carrying `data-testid="avatar-face-palette"`. The palette SHALL hold two tabs above one grid of faces: **People**, with the 124 faces of the Fluent Emoji Flat set (`assets/avatars/smyley/flat/`) other than the robot, and **AI**, with the 12 robots (`assets/avatars/robots/`) and the Fluent "robot" face, 13 faces in all. Each face SHALL be a button showing the face and having an accessible name and a tooltip in the language of the interface. The tabs SHALL carry `data-testid="avatar-tab-people"` and `data-testid="avatar-tab-ai"`, SHALL expose the selected one with `aria-selected`, and SHALL be named in the language of the interface (see `i18n`). The palette SHALL open on the tab that holds the current face of the avatar, People when the face is held by neither tab. Pressing a tab SHALL show its grid, SHALL NOT change the avatar and SHALL add no undo step. Any face of either tab SHALL be given to any avatar, whatever its role and whatever its current face. The Face button SHALL expose the palette with `aria-expanded` and SHALL show the current face. The button of the current face SHALL be shown as pressed. Pressing a face SHALL give that face to the avatar and close the palette, as one undo step; pressing the current face SHALL close the palette and add no undo step. Escape, or a press outside the palette and the toolbar, SHALL close the palette without changing the avatar; Escape SHALL NOT clear the selection and SHALL return the keyboard focus to the Face button. Every tab and every face of the palette SHALL be reachable with the keyboard (Tab, then Enter or Space). The palette SHALL be drawn in screen pixels, SHALL keep the same width on both tabs, SHALL be placed above the avatar toolbar and below it when there is no room above, SHALL stay inside the board, and SHALL scroll when the window is too short to show it all.

#### Scenario: The grid lists every smiley
- **WHEN** the user selects an avatar with the face "grinning-face" and presses the Face button
- **THEN** the People tab is selected and its grid shows 124 face buttons, each with an accessible name, and none of them is the face "robot"

#### Scenario: The AI tab lists the robots
- **WHEN** the user presses the Face button, then the AI tab
- **THEN** the AI tab is selected and its grid shows 13 face buttons, each with an accessible name: "robot-01" to "robot-12" and "robot"

#### Scenario: The grid opens on the tab of the current face
- **WHEN** the user selects a robot avatar with the face "robot-05" and presses the Face button
- **THEN** the AI tab is selected, and the face button "robot-05" is the only one shown as pressed

#### Scenario: Choosing a face changes the avatar
- **WHEN** the user selects an avatar with the face "grinning-face", presses the Face button and presses the face "alien"
- **THEN** the avatar shows the face "alien", the palette is closed and the avatar is still selected

#### Scenario: A robot is chosen on a smiley avatar
- **WHEN** the user selects an avatar with the face "grinning-face", presses the Face button, then the AI tab, then the face "robot-07"
- **THEN** the avatar shows the face "robot-07", keeps its role, the palette is closed, and the avatar is still selected

#### Scenario: A smiley is chosen on a robot avatar
- **WHEN** the user selects a robot avatar, presses the Face button, then the People tab, then the face "alien"
- **THEN** the avatar shows the face "alien" and keeps its role

#### Scenario: Changing the tab changes nothing
- **WHEN** the user opens the face palette on an avatar with the face "grinning-face", presses the AI tab, then the People tab, closes the palette, and presses undo
- **THEN** the face of the avatar is "grinning-face" at every step and the undo reverted the step before the palette was opened

#### Scenario: The palette keeps its width on both tabs
- **WHEN** the user opens the face palette and presses the AI tab
- **THEN** the palette has the same width as on the People tab

#### Scenario: The current face is marked
- **WHEN** the user opens the face palette on an avatar with the face "alien"
- **THEN** the face button "alien" is the only one shown as pressed

#### Scenario: The Face button shows the current face
- **WHEN** the user changes the face of the selected avatar to "alien", then to "robot-03"
- **THEN** the Face button of the toolbar shows the "alien" smiley, then the "robot-03" robot

#### Scenario: Choosing the same face adds no step
- **WHEN** the user creates an avatar, changes its face to "alien", opens the palette again, presses "alien", and presses undo once
- **THEN** the avatar shows the face "grinning-face": the undo reverted the face change, not a second step for "alien"

#### Scenario: Escape closes the grid only
- **WHEN** the face palette is open and the user presses Escape
- **THEN** the palette is closed, the face is unchanged, the avatar is still selected, and the Face button has the keyboard focus

#### Scenario: A press outside closes the grid
- **WHEN** the face palette is open and the user clicks the empty canvas
- **THEN** the palette is closed, the face is unchanged and nothing is selected

#### Scenario: A face is chosen with the keyboard
- **WHEN** the face palette is open and the user presses Tab until the face "alien" has the focus, then presses Enter
- **THEN** the avatar shows the face "alien" and the palette is closed

#### Scenario: A robot is chosen with the keyboard
- **WHEN** the face palette is open, the user presses Tab until the AI tab has the focus, presses Enter, then presses Tab until the face "robot-02" has the focus, then presses Enter
- **THEN** the avatar shows the face "robot-02" and the palette is closed

#### Scenario: The grid scrolls in a short window
- **WHEN** the window is 400 pixels high and the face palette is open
- **THEN** every face of the selected tab can be reached by scrolling the palette, which stays inside the board

### Requirement: The role is Member or Lead

The system SHALL let the user switch the role of the selected avatar between Member and Lead with the Role button, as one undo step. The button SHALL expose the state to assistive technology (`aria-pressed`: pressed for Lead) and SHALL show it with its icon, with no word; its accessible name SHALL be the same in both states. A new avatar SHALL be a Member. The role has no other effect than the look of the disc (H2): the system SHALL NOT limit the number of Lead avatars in a Crew, a Forum or a Base ("Not established" in `unfix/02-lire-le-schema.md`), and SHALL NOT warn about it.

#### Scenario: The Role button makes a Lead
- **WHEN** the user selects a Member avatar and presses the Role button
- **THEN** the avatar is drawn as a Lead (grey disc, double ring) and the Role button is pressed

#### Scenario: The Role button gives back a Member
- **WHEN** the user presses the Role button on a Lead avatar
- **THEN** the avatar is drawn as a Member (white disc) and the Role button is not pressed

#### Scenario: Several Leads are allowed
- **WHEN** the user makes two avatars of the same Base Lead, one after the other
- **THEN** both are drawn as Lead and no message is shown

### Requirement: An avatar has an optional name under its disc

The system SHALL let the user write a name for an avatar, as plain text on one line, shown under the disc, centered (P5). An avatar SHALL have no name until the user first writes one: an avatar never named holds no text and draws nothing under its disc. The name field SHALL open when the user presses the Name button, when the user double clicks the avatar or its name, and when the user presses Enter while the avatar is the only selected shape. While it is open, the field SHALL be under the disc where the name is shown, the caret at the end of the name, no avatar toolbar SHALL be shown, and the text toolbar SHALL be shown with only the Font and the Text color sub-menus and the text size control of `text-style` — no bold, italic, heading, bullet, link or alignment button, since the name is plain text — and the keyboard and the pointer belong to the field as for any text (see `post-it`). Enter SHALL leave the edit mode and keep the name (the name has one line: a line feed typed or pasted SHALL become a space). Escape, or a press outside, SHALL leave it and keep the name, as for any text (see `post-it`). A name left empty, or emptied, SHALL leave the avatar with no text and nothing drawn under it. The name SHALL be kept as written, with no format: characters such as `*`, `#` or `[` typed in it SHALL be shown as typed. The name SHALL be drawn at a size of 8 document units, or at the imposed text size of the avatar when it holds one (see `text-style`), in black — unless the shape holds a text color, which replaces it for the whole name, Automatic being that black (see `text-style`) — in the font of the shape, cut at the edge of its text box when it does not fit — or, at an imposed size, drawn beyond both sides of its box, visible and never cut (see "The name of an avatar has a text box under its disc" in `text-box`); the size of the avatar SHALL NOT change with its name. The **text box** of the avatar (see `text-box`) is the tight box of its name: it hugs the letters of the name, is one line high, is centred under the disc, and is never wider than the field of 96 document units of its kind, which bounds it (see "A shape without a text box hugs its text" in `text-box`). The user may select the box on the name, move it inside the rectangle that holds the disc and the field, widen or narrow it, and press the reset button to give the tight box back, and the name SHALL be drawn in the box, cut at its edge; an avatar with no text box SHALL keep the tight box of its name. While the name exists, the box of its letters is clickable (see "An avatar is drawn as a smiley on a disc"): a press on it SHALL select the avatar, a drag from it SHALL move the avatar, and a double click on it SHALL open the field; once the name is emptied, nothing under the disc is clickable. Leaving the edit mode with a name equal to the one the avatar had SHALL add no undo step.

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
- **THEN** the toolbar of the open text is shown with only the font and the text color buttons and the text size control, with no bold, italic, heading, bullet, link or alignment button, and the formatting shortcuts do not change the name

#### Scenario: The name takes the font of the shape
- **WHEN** an avatar has the name "Alice" and the user gives it the font Caveat
- **THEN** "Alice" is drawn in Caveat under the disc

#### Scenario: The name takes the text color of the shape
- **WHEN** an avatar has the name "Alice" and the user gives it the text color Violet
- **THEN** "Alice" is drawn `#6c3faf`

#### Scenario: Automatic keeps the name black
- **WHEN** an avatar whose name is drawn Violet is selected and the user presses the Automatic swatch
- **THEN** "Alice" is drawn black again

#### Scenario: The clickable box follows the font
- **WHEN** an avatar has the name "Alice", the user gives it the font Caveat, and then clicks on the name under the disc
- **THEN** the avatar is the only selected shape

#### Scenario: A long name in a wider font is still cut
- **WHEN** an avatar with a name of 80 letters is given the font Caveat
- **THEN** the name is drawn on one line, cut at the edge of its field, and the avatar keeps its size

#### Scenario: A long name is cut, not wrapped
- **WHEN** an avatar has a name of 80 letters
- **THEN** the name is drawn on one line, cut at the edge of its field, and the avatar keeps its size

#### Scenario: An avatar name at 12 is drawn at 12 under the avatar
- **WHEN** an avatar is named "Alice" and the user types 12 in the size field of its toolbar and presses Enter
- **THEN** "Alice" is drawn at 12 on one line, centred under the disc, the avatar holds the size 12 and keeps its size, and a press on the name selects the avatar

#### Scenario: A long name at an imposed size is drawn whole beyond its field
- **WHEN** an avatar has a name of 30 letters and the user gives it the size 14
- **THEN** the name is drawn at 14 on one line, centred under the disc, its letters beyond the field of 96 units are drawn and visible, and the avatar keeps its size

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

### Requirement: An avatar can be deleted from its toolbar

The system SHALL delete the selected avatar when the user presses the Delete button of its toolbar, with no confirmation, with the same effect as the Delete key (see `shape-lifecycle`): the avatar leaves the document and the drawing, its parent and the other shapes of that parent stay, the selection is empty and the toolbar is gone, as one undo step.

#### Scenario: The Delete button removes the avatar
- **WHEN** the user selects an avatar and presses the Delete button of its toolbar
- **THEN** the avatar is gone from the document and from the drawing, nothing is selected and no toolbar is shown

#### Scenario: Deleting an avatar leaves its Base alone
- **WHEN** a Base holds a Crew bar and an avatar and the user deletes the avatar with the toolbar
- **THEN** the Base and the Crew bar are still there

#### Scenario: The Delete key does the same
- **WHEN** the user selects an avatar and presses the Delete key
- **THEN** the avatar is gone from the document and from the drawing, nothing is selected and no toolbar is shown

### Requirement: Avatar gestures are undo steps

The system SHALL make each of these gestures one undo step, covered by Cmd/Ctrl+Z and by redo like the other gestures (see `undo-redo`): creating an avatar, changing its face, changing its role, writing, changing or emptying its name, and deleting it. The face, role and name of an avatar after undo and redo SHALL be those it had before and after the gesture, and the avatar SHALL keep its id. The selection, the open grid and the avatar toolbar are not undo steps.

#### Scenario: Undo removes a created avatar
- **WHEN** the user creates an avatar and presses undo once
- **THEN** the avatar is gone from the document and from the drawing

#### Scenario: Undo gives back the previous face
- **WHEN** the user changes the face of an avatar from "grinning-face" to "alien" and presses undo once
- **THEN** the avatar shows the face "grinning-face"

#### Scenario: Redo gives back the new face
- **WHEN** the user changes the face to "alien", undoes and redoes
- **THEN** the avatar shows the face "alien" again

#### Scenario: Undo gives back the previous role
- **WHEN** the user makes an avatar Lead and presses undo once
- **THEN** the avatar is drawn as a Member

#### Scenario: Undo removes a written name
- **WHEN** the user writes the name "Alice" and presses undo once
- **THEN** the avatar holds no text and nothing is drawn under its disc

#### Scenario: Redo gives back the name
- **WHEN** the user writes the name "Alice", undoes and redoes
- **THEN** "Alice" is drawn again under the disc

#### Scenario: Undo of an emptied name gives back the name
- **WHEN** an avatar has the name "Alice", the user empties the name and presses undo once
- **THEN** "Alice" is drawn again under the disc

#### Scenario: Undo gives back a deleted avatar
- **WHEN** the user deletes an avatar with the Delete button and presses undo once
- **THEN** the avatar is back with its id, its position, its face, its role, its name and its place in the paint order

#### Scenario: One gesture is one step
- **WHEN** the user changes the face, then the role, then writes a name, and presses undo three times
- **THEN** after the first undo the name is gone, after the second the role is Member again, after the third the face is the first one

#### Scenario: The grid and the toolbar are not undo steps
- **WHEN** the user creates an avatar, selects it, opens the grid, closes it with Escape, and presses undo once
- **THEN** the avatar is gone: the creation was the last undo step

### Requirement: The name of an avatar follows the avatar names size of the document

The name of an avatar that holds no size of its own SHALL be drawn at the size the document gives to the avatar names (see "The document gives a text size to each family of elements" in `text-style`), and at 8 when the document gives none. Its own size, when it holds one, SHALL win. At a size of the family, the name SHALL be laid out as at an imposed size: one plain line centred under the disc, drawn beyond both sides of its box when it is wider, visible and never cut (see "The name of an avatar has a text box under its disc" in `text-box`), the avatar keeping its size. The open name field SHALL show the name at the same size, and its text box SHALL hug the name at that size.

#### Scenario: Avatar names at 12 are drawn at 12
- **WHEN** an avatar is named "Alice" and the user sets the avatar names size to 12 in the Properties dialog and presses Apply
- **THEN** "Alice" is drawn at 12 under the disc and the avatar keeps its size and holds no size of its own

#### Scenario: The open name is at the family size
- **WHEN** the avatar names size is 12 and the user double clicks the name "Alice" of an avatar
- **THEN** the name field is open and shows "Alice" at 12

#### Scenario: A long name at the family size is drawn whole
- **WHEN** an avatar is named "Alexandra Montgomery" and the avatar names size is 20
- **THEN** the whole name is drawn at 20 on one line, centred under the disc and beyond both sides of its field, and nothing is cut
