# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The face is chosen in a grid of every smiley`
- TO: `### Requirement: The face is chosen in a grid with a People tab and an AI tab`

## MODIFIED Requirements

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

### Requirement: The face is chosen in a grid with a People tab and an AI tab

The system SHALL open, when the user presses the Face button, the face palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, carrying `data-testid="avatar-face-palette"`. The palette SHALL hold two tabs above one grid of faces: **People**, with the 124 faces of the Fluent Emoji Flat set (`assets/avatars/smyley/flat/`) other than the robot, and **AI**, with the 12 robots (`assets/avatars/robots/`) and the Fluent "robot" face, 13 faces in all. Each face SHALL be a button showing the face and having an accessible name and a tooltip in the language of the interface. The tabs SHALL carry `data-testid="avatar-face-tab-people"` and `data-testid="avatar-face-tab-ai"`, SHALL expose the selected one with `aria-selected`, and SHALL be named in the language of the interface (see `i18n`). The palette SHALL open on the tab that holds the current face of the avatar, People when the face is held by neither tab. Pressing a tab SHALL show its grid, SHALL NOT change the avatar and SHALL add no undo step. Any face of either tab SHALL be given to any avatar, whatever its role and whatever its current face. The Face button SHALL expose the palette with `aria-expanded` and SHALL show the current face. The button of the current face SHALL be shown as pressed. Pressing a face SHALL give that face to the avatar and close the palette, as one undo step; pressing the current face SHALL close the palette and add no undo step. Escape, or a press outside the palette and the toolbar, SHALL close the palette without changing the avatar; Escape SHALL NOT clear the selection and SHALL return the keyboard focus to the Face button. Every tab and every face of the palette SHALL be reachable with the keyboard (Tab, then Enter or Space). The palette SHALL be drawn in screen pixels, SHALL keep the same width on both tabs, SHALL be placed above the avatar toolbar and below it when there is no room above, SHALL stay inside the board, and SHALL scroll when the window is too short to show it all.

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
