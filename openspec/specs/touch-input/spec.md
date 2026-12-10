# touch-input Specification

## Purpose

Defines how the board page answers fingers: which device class it runs on (phone, tablet or desktop), the touch gestures of the camera, the view-only phone, and the basic finger editing of a tablet with its touch toolbar, so that participants of a workshop can use the devices they bring (decision 0101). The mouse and pen gestures stay those of `board-interaction`.

## Requirements

### Requirement: The page knows whether it runs on a phone, a tablet or a desktop

The page SHALL classify its device when it loads and again whenever the size of its window changes: a **phone** when the primary pointer is coarse and the shorter side of the window is under 600 CSS pixels, a **tablet** when the primary pointer is coarse and the shorter side is 600 CSS pixels or more, and a **desktop** otherwise. A page in the desktop shell (spec `desktop-shell`) SHALL always be a desktop, whatever its pointer and its size, so that the local desktop app never changes. A phone SHALL hide the main toolbar, the shape palette, the zoom controls and every style and text toolbar, and SHALL show the notice "View only on a phone". A tablet SHALL hide the shape palette and every style and text toolbar, and SHALL show the touch toolbar (see "A tablet has a minimal touch toolbar"). A desktop SHALL show its toolbars as before, with no touch toolbar and no notice.

#### Scenario: A phone shows the view-only notice and no editing toolbar
- **GIVEN** a browser emulating a phone (touch, coarse pointer, a window of 390 by 664 CSS pixels)
- **WHEN** it opens the board page
- **THEN** the page shows the notice "View only on a phone", and shows no main toolbar, no shape palette, no zoom controls and no touch toolbar

#### Scenario: A tablet shows the touch toolbar instead of the shape palette
- **GIVEN** a browser emulating a tablet (touch, coarse pointer, a window of 810 by 1080 CSS pixels)
- **WHEN** it opens the board page holding a selected Post-it
- **THEN** the page shows the touch toolbar with the buttons "Post-it", "Edit text", "Undo" and "Redo", and shows no shape palette, no style or text toolbar of the Post-it and no view-only notice

#### Scenario: A desktop keeps its toolbars
- **GIVEN** a desktop browser (fine pointer, no touch)
- **WHEN** it opens the board page
- **THEN** the page shows the main toolbar, the shape palette and the zoom controls, and shows no touch toolbar and no view-only notice

#### Scenario: The desktop app is always a desktop
- **GIVEN** the page runs in the desktop shell
- **WHEN** its class is computed for a coarse pointer and a short side of 390, then of 810 CSS pixels
- **THEN** the class is a desktop both times

### Requirement: One finger on the background pans the board

A touch press on the background of the board (a point where a press would hit no shape and no handle) SHALL pan the camera by the movement of the finger, on every device class, instead of drawing a rectangle. A tap on the background SHALL behave as a click on the background. Panning SHALL NOT change the document, the selection or the history.

#### Scenario: A swipe on the background pans the board
- **GIVEN** a tablet page holding a selected Post-it
- **WHEN** a finger presses an empty place of the board, moves 100 pixels to the left and lifts
- **THEN** the Post-it appears 100 screen pixels further left, its position in the document is unchanged, no rectangle was drawn, the Post-it is still selected and the Undo button is disabled

#### Scenario: A tap on the background clears the selection
- **GIVEN** a tablet page holding a selected Post-it
- **WHEN** a finger taps an empty place of the board
- **THEN** no shape is selected

### Requirement: Two fingers zoom and pan the board

Two fingers on the board SHALL move the camera on every device class: the zoom SHALL follow the ratio of the distance between the fingers to their distance when the second finger landed, kept within 5 % and 800 %, and the document point that was under the midpoint of the fingers when the second finger landed SHALL stay under their midpoint. A second finger that lands during a one-finger gesture SHALL cancel that gesture as Escape does during a gesture (see "Canceling a gesture" in `board-interaction`) before the camera moves. Moving the camera SHALL NOT change the document or the history.

#### Scenario: Spreading two fingers zooms in about their midpoint
- **GIVEN** a tablet page at a zoom of 100 % holding a Post-it
- **WHEN** two fingers press 100 pixels apart, centred on a point of the Post-it, and spread to 200 pixels apart about the same centre
- **THEN** the zoom is 200 %, the same point of the Post-it is still under the centre of the fingers, and the Undo button is disabled

#### Scenario: Moving two fingers together pans the board
- **GIVEN** a tablet page at a zoom of 100 % holding a Post-it
- **WHEN** two fingers press 100 pixels apart and both move 80 pixels down
- **THEN** the zoom is still 100 % and the Post-it appears 80 screen pixels lower

#### Scenario: A pinch stops at the zoom bounds
- **GIVEN** a tablet page at a zoom of 100 %
- **WHEN** two fingers pinch in repeatedly, then spread repeatedly
- **THEN** the zoom stops at 5 % while pinching in, and stops at 800 % while spreading

#### Scenario: Two fingers zoom a phone page
- **GIVEN** a phone page at a zoom of 100 % holding a Post-it
- **WHEN** two fingers press 100 pixels apart and spread to 200 pixels apart about the same centre
- **THEN** the zoom is 200 % and the position of the Post-it in the document is unchanged

#### Scenario: A second finger cancels the drag of a shape
- **GIVEN** a tablet page holding a Post-it
- **WHEN** a finger drags the Post-it 100 pixels to the right and, without lifting it, a second finger presses the board
- **THEN** the Post-it is back at its position from before the drag and the Undo button is disabled

### Requirement: A finger shows no pointer to the others

A touch pointer SHALL send no presence pointer to the other participants of an online board (spec `presence`): a finger has no hover, and its last point would stay on the others' screens.

#### Scenario: A swipe of a guest shows no pointer
- **GIVEN** an owner "Ada" on a desktop and a guest "Bob" on a tablet, on the same online board
- **WHEN** Bob swipes the background of the board with a finger
- **THEN** Ada's page shows no pointer labelled "Bob"

### Requirement: A phone is view only

A page of the phone class SHALL be view only, whatever its role and whether it is online or not: every touch gesture with one finger SHALL pan the camera, a tap SHALL select nothing and open nothing, and the board SHALL be read-only as a reader's is (spec `online-client`, "A reader's board is read-only"): a gesture SHALL change nothing in the document, send nothing and leave no undo step. The board SHALL stay view only after the page joins its board again.

#### Scenario: A tap on a phone selects nothing
- **GIVEN** an owner "Ada" on a desktop and a guest "Bob" on a phone, on the same online board holding a Post-it
- **WHEN** Bob taps the Post-it
- **THEN** Bob's page selects nothing and Ada's page shows no lock "Selected by Bob"

#### Scenario: A swipe from a shape on a phone pans the board
- **GIVEN** an owner on a desktop and a guest on a phone, on the same online board holding a Post-it
- **WHEN** the guest presses the Post-it with a finger, moves 100 pixels to the right and lifts
- **THEN** the Post-it appears 100 screen pixels further right on the phone, its position in the document is unchanged, and the owner's page receives nothing

#### Scenario: A double tap on a phone opens no text
- **GIVEN** a phone page holding a Post-it
- **WHEN** a finger taps the Post-it twice quickly
- **THEN** no text editor is open and no shape is selected

#### Scenario: A phone stays view only after a reconnection
- **GIVEN** an owner on a desktop and a guest on a phone, on the same online board holding a Post-it, the connection of the phone lost and come back
- **WHEN** a mouse paired with the phone drags the Post-it 100 pixels to the right
- **THEN** the position of the Post-it in the document is unchanged on the phone, and the owner's page receives nothing

### Requirement: A finger edits on a tablet

On a page of the tablet class that is not read-only, a touch press on a shape SHALL act as a press of the primary mouse button there (see `board-interaction`): a tap selects the shape, a drag past the threshold moves it with what it carries, as one undoable step, and a double tap opens the text of the shape for editing with the keyboard focus in the text, so that the browser shows its on-screen keyboard. A tap outside the open text SHALL close it.

#### Scenario: A tap on a shape selects it on a tablet
- **GIVEN** a tablet page holding a Post-it
- **WHEN** a finger taps the Post-it
- **THEN** the Post-it is the only selected shape

#### Scenario: A finger drags a shape on a tablet
- **GIVEN** an owner on a desktop and a guest on a tablet, on the same online board holding a Post-it
- **WHEN** the guest drags the Post-it 150 pixels to the right with a finger
- **THEN** the Post-it has moved 150 screen pixels to the right on the tablet, and the owner's page shows it at the same position in the document

#### Scenario: Undo and Redo take back and replay the drag of a finger
- **GIVEN** a tablet page where a finger dragged a Post-it 150 pixels to the right
- **WHEN** the user taps the Undo button, then the Redo button
- **THEN** after Undo the Post-it is at its position from before the drag, and after Redo it is 150 screen pixels to the right again

#### Scenario: A double tap opens the text of a Post-it
- **GIVEN** a tablet page holding a Post-it with the text "A"
- **WHEN** a finger taps the Post-it twice quickly, the user types "B", then a finger taps an empty place of the board
- **THEN** while typing the text of the Post-it had the keyboard focus, and the text of the Post-it is "AB"

#### Scenario: Undo takes back a text typed on a tablet
- **GIVEN** a tablet page where a double tap opened a Post-it with the text "A", the user typed "B" and a tap closed it
- **WHEN** the user taps the Undo button, then the Redo button
- **THEN** after Undo the text of the Post-it is "A", and after Redo it is "AB"

### Requirement: A tablet has a minimal touch toolbar

A page of the tablet class SHALL show a touch toolbar with four buttons, in this order: "Post-it" arms the Post-it creation tool, so that the next tap on the board creates a Post-it centred on the tap, open for editing (spec `post-it`, "A created post-it opens for editing"), and a second press disarms it; "Edit text" opens the text of the only selected shape, as Enter does, and is disabled when no single shape with a text is selected; "Undo" and "Redo" take back and replay the last gesture of the page, as Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z do (in an online document the page's own gestures only), and are disabled when there is nothing to take back or to replay. A page whose board is read-only for its role (a reader) SHALL show no touch toolbar.

#### Scenario: The Post-it button creates a Post-it at the next tap
- **GIVEN** a tablet page holding no shape
- **WHEN** the user taps the "Post-it" button, then taps an empty place of the board, then types "Idea"
- **THEN** a Post-it centred on the tap exists, it is the only selected shape, its text had the keyboard focus, the "Post-it" button is no longer pressed, and once closed the text of the Post-it is "Idea"

#### Scenario: Undo removes the created Post-it and Redo brings it back
- **GIVEN** a tablet page where the "Post-it" button and a tap created a Post-it, then a tap on the background closed it
- **WHEN** the user taps the Undo button, then the Redo button
- **THEN** after Undo the board holds no Post-it, and after Redo it holds the Post-it at the same position

#### Scenario: Undo on a tablet takes back only its own gesture
- **GIVEN** an owner "Ada" on a desktop and a guest "Bob" on a tablet, on the same online board holding the Post-its "X" and "Y"; Ada drags "X" 100 pixels down, then Bob drags "Y" 150 pixels to the right with a finger
- **WHEN** Bob taps the Undo button
- **THEN** on both pages "Y" is back at its position from before Bob's drag and "X" stays where Ada put it, and Bob's Undo button is disabled

#### Scenario: Edit text opens the text of the selected shape
- **GIVEN** a tablet page holding a Post-it
- **WHEN** a finger taps the Post-it, then the user taps the "Edit text" button and types "B"
- **THEN** the text of the Post-it had the keyboard focus and holds "B"

#### Scenario: Edit text is disabled with no selection
- **GIVEN** a tablet page holding a Post-it and no selection
- **WHEN** the page is shown
- **THEN** the "Edit text" button is disabled

#### Scenario: Undo and Redo are disabled with nothing to take back
- **GIVEN** a tablet page just opened, with no gesture made
- **WHEN** the page is shown
- **THEN** the "Undo" and "Redo" buttons are disabled

#### Scenario: A reader's tablet shows no touch toolbar
- **GIVEN** an owner on a desktop and a reader on a tablet, on the same online board
- **WHEN** the reader's page has joined the board
- **THEN** the reader's page shows no touch toolbar, and a swipe on its background still pans its board

### Requirement: A phone keeps the Lead button and the account menu

The bar of a phone page joined as a signed-in owner SHALL show the Lead the workshop icon button (see `facilitation`) before the list of participants, and the owner's own avatar SHALL open the account menu as on a desktop (see `owner-auth`, "The account menu opens from the owner's own avatar"). The phone bar SHALL show no account button besides the avatar, no Share button, and SHALL stay no wider than the screen.

#### Scenario: A phone owner opens the account menu from its avatar
- **GIVEN** a signed-in owner named "Ada" on its online board on a phone (a coarse pointer, a window of 390 by 844)
- **WHEN** it taps its own avatar "AD"
- **THEN** the account menu opens with the field "Display name" and the button "Sign out", the bar of the phone holds no other button named "Account: Ada", and the page is no wider than the screen

#### Scenario: A phone owner sees the Lead button as an icon
- **GIVEN** a signed-in owner on its online board on a phone
- **WHEN** the board has joined
- **THEN** the bar of the phone holds a button named "Lead the workshop" that shows no visible text, before the list of participants, and no button named "Share"
