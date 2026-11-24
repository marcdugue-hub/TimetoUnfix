# base-toolbar Specification

## Purpose

Defines the small toolbar of a selected Base: when and where it appears, the four buttons that change the type of the Base in place, and the seven swatches that give it a white or grey fill or take it away.

## Requirements

### Requirement: Selecting one Base shows its toolbar

The system SHALL show the Base toolbar when exactly one Base, of any of the four types, is selected, no gesture is running (no drag, no resize, no rectangle and no lasso) and the label of the Base is not open for editing. It SHALL be placed above the Base, or below it when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the Base when the camera moves, after a move and after a resize. It SHALL leave a gap of at least 12 screen pixels between itself and the edge of the Base it faces, farther than the 6 screen pixels within which a resize handle is hit, so that the eight handles stay reachable (see `shape-resize`). A press on the toolbar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. It SHALL hold nine buttons, in this order: the four buttons of the type toggle, with a divider after them, then the fill button of "The fill is chosen among seven swatches", with a divider after it, then the icon color button of "The Base toolbar holds the icon color sub-menu", then a divider and the font and the text color buttons of "The Base toolbar holds the font and the text color sub-menus", then a divider and the marker button of "The Base toolbar reduces a Base to a marker and enlarges it back" in `base-marker`; each SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. The marker button SHALL carry `data-testid="base-marker"`, SHALL be drawn with one pictogram of the interface, and SHALL carry the command of the slot it offers: "Reduce to marker" in English and "Réduire en marqueur" in French in a Base that holds no shape and is not a marker, "Enlarge" in English and "Agrandir" in French in a marker. It SHALL be shown only when the slot offers a command, so a Base that holds at least one shape SHALL hold eight buttons and no marker button. Opening a sub-menu SHALL NOT change the size of the toolbar (see "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`). When the Base carries a text box (see `text-box`), the toolbar SHALL hold a tenth button after the marker button and after a divider: the reset button of `text-box`, with the same name, test id, marking and undo step as there; a marker SHALL show no reset button, since the text box of a Base does not apply to a marker. A box in the auto mode of `text-box`, which hugs the text and is not stored, SHALL NOT be a text box for that button: a Base whose label hugs its text SHALL show nine buttons. It SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is not a Base. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks the outline of a Base
- **THEN** a toolbar is shown above it, centered on it, holding the four type buttons, then the fill button, then the icon color button, then the font and the text color buttons, then the marker button, and the Base is the only selected shape

#### Scenario: The toolbar appears when the Base is clicked inside
- **WHEN** the user clicks inside a Base, away from its outline and from its members
- **THEN** the Base is the only selected shape and its toolbar is shown

#### Scenario: The toolbar is shown for each Base type
- **WHEN** the user selects in turn a Base of each of the four types
- **THEN** the toolbar is shown each time, with the button of the type of that Base pressed

#### Scenario: The toolbar holds one fill button
- **WHEN** a Base with the fill `#bfbfbf` is selected
- **THEN** its toolbar holds one fill button, which shows `#bfbfbf`, and no fill swatch is on the toolbar

#### Scenario: The Base toolbar keeps its width when the fill palette opens
- **WHEN** a Base is selected, the user notes the width of its toolbar, then presses the fill button
- **THEN** the toolbar has the same width, the fill palette is open, and the Base is still the only selected shape

#### Scenario: The toolbar goes under the Base when there is no room
- **WHEN** a Base lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the Base, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The toolbar stays inside the board
- **WHEN** a Base lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the Base

#### Scenario: The toolbar leaves the top handles reachable
- **WHEN** the toolbar is shown above a selected Base and the user presses 4 screen pixels above the middle of its top edge
- **THEN** the bottom edge of the toolbar is at least 12 screen pixels above the top edge of the Base, and the press starts a resize of the Base and not a press on the toolbar

#### Scenario: The toolbar has no visible text
- **WHEN** the Base toolbar is shown
- **THEN** each of its buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar
- **THEN** no Base toolbar is shown

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects a Base and a Crew bar together
- **THEN** no Base toolbar is shown

#### Scenario: The toolbar is not shown with no selection
- **WHEN** a Base is selected and the user clicks the empty canvas
- **THEN** no Base toolbar is shown

#### Scenario: The toolbar hides while the Base is dragged and follows it after the drop
- **WHEN** the user presses the outline of a selected Base and drags it
- **THEN** no Base toolbar is shown during the drag, and it is shown again above the Base at its new place after the release

#### Scenario: The toolbar hides while the Base is resized and follows the new top edge
- **WHEN** the user selects a Base and drags its bottom right handle
- **THEN** no Base toolbar is shown during the resize, and it is shown again above the Base, clear of the top handles, after the release

#### Scenario: The toolbar hides while the label is open
- **WHEN** the user double clicks the label of a selected Base so that its text is open for editing
- **THEN** no Base toolbar is shown, and it is back after the user leaves the edit mode

#### Scenario: The toolbar follows the camera
- **WHEN** a Base is selected and the user pans the camera
- **THEN** the toolbar stays above the Base

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** a Base is selected and the user presses a button of its toolbar
- **THEN** the Base is still the only selected shape and the toolbar is still shown

#### Scenario: The toolbar works with the keyboard
- **WHEN** a Base is selected and the user presses Tab until a type button has the focus, then presses Enter
- **THEN** the type of the Base changes

#### Scenario: The toolbar holds the marker button after the text color button
- **WHEN** an empty Base is selected in English
- **THEN** the button with the test id `base-marker` is the last of the nine, after the font button and the text color button, and it is named "Reduce to marker"

#### Scenario: A Base that holds a shape shows no marker button
- **WHEN** a Base that holds a Crew bar is selected
- **THEN** its toolbar holds no button with the test id `base-marker`

#### Scenario: A marker offers Enlarge in the same slot
- **WHEN** a marker is selected in English, then in French
- **THEN** the button with the test id `base-marker` is named "Enlarge", then "Agrandir"

#### Scenario: The marker button works with the keyboard
- **WHEN** an empty Base is selected and the user presses Tab until the marker button has the focus, then presses Enter
- **THEN** the Base is 64 by 64 and is drawn as a marker

### Requirement: The type toggle changes the kind in place

The system SHALL offer one button per Base type, in this order: Fully Integrated, Strongly Aligned, Loosely Aligned, Fully Segregated. Each button SHALL be drawn as a mini outline of its type, with the pattern of that type (V8 in `unfix/02-lire-le-schema.md`), SHALL be named and described by the name of that Base type in the language of the interface, and SHALL expose the state of the selected Base with `aria-pressed`: exactly one button SHALL be pressed, the one of the type the Base has. Pressing the button of another type SHALL change the kind of the selected shape in place: the shape SHALL keep its id, its position, its size, its label text, its fill, its parent and its members, and its place in the paint order; only its kind SHALL change. The change SHALL be one undo step (see `undo-redo`), the Base SHALL stay the only selected shape, and the toolbar SHALL show the new type as pressed. Pressing the button of the type the Base already has SHALL change nothing and SHALL add no undo step.

#### Scenario: The type buttons are the four Base types
- **WHEN** the toolbar is shown in English
- **THEN** its first four buttons are named "Fully Integrated Base", "Strongly Aligned Base", "Loosely Aligned Base" and "Fully Segregated Base", in that order

#### Scenario: Pressing another type changes the kind in place
- **WHEN** a Strongly Aligned Base at a known place with the label "Sales" is the only selected shape and the user presses the "Fully Segregated Base" button
- **THEN** the shape is a Fully Segregated Base with the same id, position, size and label, and it is still the only selected shape

#### Scenario: The current type is marked
- **WHEN** a Loosely Aligned Base is selected
- **THEN** the "Loosely Aligned Base" button is the only one shown as pressed

#### Scenario: Pressing the current type adds no step
- **WHEN** the user selects a Base, presses the button of its current type, and presses undo once
- **THEN** the Base is gone: the undo reverted its creation, not a second step for the type

#### Scenario: A type change keeps the members
- **WHEN** a Base holding a Crew bar and an avatar is selected and the user presses another type button, then drags the Base
- **THEN** the Crew bar and the avatar are still members of the Base and move with it

#### Scenario: A type change keeps the place in the paint order
- **WHEN** a document holds a Base with a Crew bar as member and a Post-it in front of both, and the user changes the type of the Base
- **THEN** the Base is still the first of the three in the paint order

#### Scenario: A type change keeps the label and the fill
- **WHEN** a Base with the label "Platform" and the fill `#bfbfbf` is selected and the user presses another type button
- **THEN** the Base still holds "Platform" and `#bfbfbf`, and it is drawn with them

#### Scenario: The toolbar follows the type
- **WHEN** the user presses the "Fully Segregated Base" button on a Fully Integrated Base
- **THEN** the "Fully Segregated Base" button is pressed and the "Fully Integrated Base" button is not

### Requirement: The fill is chosen among seven swatches

The system SHALL offer the fill of a Base through one fill button in its toolbar, in place of the seven swatches that were inline. The button SHALL carry `data-testid="base-fill"`, SHALL draw the current fill as a square of that colour — and the "no fill" mark, a white square crossed by a diagonal bar, when the Base holds no fill —, SHALL have an accessible name and a tooltip in the language of the interface ("Fill" in English and "Remplissage" in French), SHALL contain no visible word, and SHALL expose whether its palette is open with `aria-expanded`. Pressing it SHALL open the fill palette of "Every sub-menu of a toolbar opens in a secondary palette" in `shape-toolbar`, carrying `data-testid="base-fill-palette"`, with seven swatches in this order: "No fill", "White" (`#ffffff`), then the greys `#e8e8e8`, `#d4d4d4`, `#bfbfbf`, `#a6a6a6` and `#8c8c8c`. Each swatch SHALL be drawn as a square of its colour and SHALL carry `data-testid="base-fill-none"` for "No fill" and `data-testid="base-fill-<hex without #>"` for the six colours; "No fill" SHALL be drawn as a white square crossed by a diagonal bar from its top left corner to its bottom right corner, the usual "none" mark, so that it reads as an explicit choice. Each swatch SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. The fill palette SHALL NOT offer the fifteen disc colours of `shape-toolbar`. When the Base holds one of the six colours, the swatch of that colour SHALL be the only one shown as pressed (`aria-pressed`); when it holds no fill, "No fill" SHALL be pressed; when it holds a colour that the palette does not offer (a document written by another version or by hand), no swatch SHALL be pressed, and the fill SHALL be kept, drawn, and shown on the fill button. Pressing a swatch SHALL set the fill of the selected Base to that colour, or remove the fill for "No fill", SHALL close the palette, and SHALL be one undo step (see `undo-redo`). Pressing the swatch of the fill the Base already has SHALL change nothing and SHALL add no undo step. A new Base SHALL have no fill. The fill SHALL NOT change the kind, the size, the position, the label, the parent, the members or the place in the paint order of the Base.

#### Scenario: A new Base has no fill
- **WHEN** the user creates a Base with its palette tile and opens the fill palette
- **THEN** the Base holds no fill, nothing is drawn inside its outline, the fill button shows the no-fill mark, and "No fill" is the only fill swatch shown as pressed

#### Scenario: The seven swatches are in order
- **WHEN** the Base toolbar is shown in English and the user presses the fill button
- **THEN** the palette holds seven swatches named "No fill", "White", "Lightest grey", "Light grey", "Medium grey", "Dark grey" and "Darkest grey", in that order

#### Scenario: Choosing a grey sets the fill
- **WHEN** a Base is selected, the user presses the fill button then the "Medium grey" swatch
- **THEN** the inside of the ellipse is filled with `#bfbfbf`, the document holds that fill for the Base, the palette is closed and the fill button shows `#bfbfbf`

#### Scenario: Choosing White sets a white fill
- **WHEN** a Base is selected, the user presses the fill button then the "White" swatch, and opens the fill palette again
- **THEN** the inside of the ellipse is drawn white, the document holds the fill `#ffffff` for the Base, the fill button shows white, and the "White" swatch is the only fill swatch shown as pressed

#### Scenario: The current fill is marked
- **WHEN** a Base with the fill `#a6a6a6` is selected and the user opens the fill palette
- **THEN** the "Dark grey" swatch is the only one shown as pressed

#### Scenario: The no-fill swatch carries the diagonal mark
- **WHEN** a Base with no fill is selected and the user opens the fill palette
- **THEN** the "No fill" swatch is drawn as a white square crossed by a diagonal bar from its top left corner to its bottom right corner, and the fill button shows the same mark

#### Scenario: Choosing White is one undo step
- **WHEN** a Base with no fill is selected, the user presses the fill button, presses "White", and presses undo once
- **THEN** the Base has no fill again, and one redo gives it the white fill back

#### Scenario: Choosing the current fill adds no step
- **WHEN** the user gives a Base the fill `#d4d4d4`, opens the fill palette and presses that swatch again, then presses undo once
- **THEN** the Base has no fill: the undo reverted the fill, not a second step for the same fill

#### Scenario: Pressing White again adds no step
- **WHEN** the user gives a Base the white fill, opens the fill palette and presses "White" again, then presses undo once
- **THEN** the Base has no fill: the undo reverted the fill, not a second step for the same fill

#### Scenario: No fill removes the fill
- **WHEN** a Base with the fill `#8c8c8c` is selected, the user opens the fill palette and presses "No fill"
- **THEN** nothing is drawn inside its outline, the document holds no fill for it, "No fill" is pressed and the fill button shows the no-fill mark

#### Scenario: No fill removes a white fill
- **WHEN** a Base with the white fill is selected, the user opens the fill palette and presses "No fill"
- **THEN** nothing is drawn inside its outline and the document holds no fill for it

### Requirement: The Base toolbar holds the icon color sub-menu

The system SHALL hold, in the Base toolbar, the color sub-menu of `shape-toolbar` after the fill button and with a divider before it. The button SHALL show the disc color of the Base (white when it holds none), SHALL carry `data-testid="shape-icon-color"`, SHALL have the same accessible name and tooltip as in the shape toolbar, and SHALL open the same popover grid of the fifteen swatches, with the same order, the same marking of the current color and the same closing rules. Choosing a swatch SHALL change the disc color of the Base only, as one undo step (see `undo-redo`), and SHALL NOT change its type, its fill, its position, its size, its label, its parent, its members or its place in the paint order. Choosing White SHALL remove the disc color, which is the default white. Pressing the swatch of the color the Base already has SHALL add no undo step. The button SHALL NOT change the fill of the Base.

#### Scenario: The Base toolbar holds the icon color button
- **WHEN** a Base is selected
- **THEN** its toolbar holds the icon color button, with the test id `shape-icon-color`, after the fill button

#### Scenario: The button opens the same palette as the shape toolbar
- **WHEN** the user presses the icon color button of the Base toolbar
- **THEN** the grid shows the same fifteen swatches, with the same test ids and the same order, as the grid of a Crew, a Forum or a Turf

#### Scenario: Choosing a color colors the disc of the Base
- **WHEN** a Base with the fill `#bfbfbf` and the type Strongly Aligned is selected and the user presses the Violet swatch
- **THEN** its disc is drawn `#6c3faf`, the Base still holds the fill `#bfbfbf` and is still a Strongly Aligned Base, and the document holds the disc color

#### Scenario: The current disc color is marked
- **WHEN** a Base whose disc color is Violet is selected and the user opens the grid of disc colors
- **THEN** the Violet swatch is the only one shown as pressed

#### Scenario: A Base with no disc color marks White
- **WHEN** a Base with no disc color is selected and the user opens the grid of disc colors
- **THEN** the White swatch is the only one shown as pressed

#### Scenario: Choosing White removes the color of the Base
- **WHEN** a Base whose disc color is Violet is selected and the user presses the White swatch
- **THEN** its disc is drawn white, the document holds no disc color for it, and its type and its fill are unchanged

#### Scenario: The icon color button changes no fill
- **WHEN** a Base with no fill is selected and the user presses the icon color button and the Violet swatch
- **THEN** the Base still has no fill and the "No fill" button is still pressed

### Requirement: The Base toolbar holds the font and the text color sub-menus

The system SHALL hold, in the Base toolbar, the Font and the Text color sub-menus of `text-style` and the text size control of "The text size is chosen with minus, a field, plus and Auto" in `text-style` as its last controls, in this order and after the icon color button, with a divider before the font button. The font button SHALL show the font of the Base and SHALL open the same list as the shape toolbars, with the same entries, the same order, the same marking of the current font and the same closing rules; the text color button SHALL show the text color of the Base and SHALL open the same grid as the shape toolbars, Automatic included. Choosing a font or a text color SHALL change the label of the Base only, as one undo step each (see `undo-redo`), and SHALL NOT change its type, its fill, its disc color, its position, its size, its parent, its members or its place in the paint order. Choosing Automatic SHALL remove the text color, which draws the label in the color of the kind: white for a Facilitation or a Capability Crew, black for a Base, a Turf, a Forum or another Crew. Choosing a text size SHALL change the label of the Base only, as one undo step (see `undo-redo`), and, for a Base drawn as a marker (see `base-marker`), the name under its ring. Choosing the value the Base already holds SHALL add no undo step.

#### Scenario: The Base toolbar holds the font and text color buttons
- **WHEN** a Base is selected
- **THEN** the last controls of its toolbar are the font button, the text color button and the text size control, with the test ids `text-font`, `text-color` and `text-size`, after the icon color button

#### Scenario: Choosing a font changes the label of the Base
- **WHEN** a Base with the label "Payments" is selected and the user presses the font button then the Caveat entry
- **THEN** the label is drawn in Caveat and the Base is still selected

#### Scenario: Choosing a text color changes the label of the Base
- **WHEN** a Base with the label "Payments" receives the text color Violet
- **THEN** the label is drawn `#6c3faf`

#### Scenario: Automatic gives the label its kind color
- **WHEN** a Base whose label is drawn Violet is selected and the user presses the Automatic swatch
- **THEN** the label is drawn black again and the document holds no text color for the Base

#### Scenario: The two buttons change no fill
- **WHEN** a Base with no fill is selected and the user chooses the font Lora and the text color Violet
- **THEN** the Base still has no fill and its type and disc color are unchanged

#### Scenario: Choosing a text size changes the label of the Base
- **WHEN** a Base with the label "Payments" is selected and the user types 24 in the size field of its toolbar and presses Enter
- **THEN** the label is drawn at 24, the Base keeps its type, its fill, its position and its size, and it is still selected
