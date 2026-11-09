## MODIFIED Requirements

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

The system SHALL hold, in the Base toolbar, the Font and the Text color sub-menus of `text-style` as its last two buttons, in this order and after the icon color button, with a divider before the font button. The font button SHALL show the font of the Base and SHALL open the same list as the shape toolbars, with the same entries, the same order, the same marking of the current font and the same closing rules; the text color button SHALL show the text color of the Base and SHALL open the same grid as the shape toolbars, Automatic included. Choosing a font or a text color SHALL change the label of the Base only, as one undo step each (see `undo-redo`), and SHALL NOT change its type, its fill, its disc color, its position, its size, its parent, its members or its place in the paint order. Choosing Automatic SHALL remove the text color, which draws the label in the color of the kind: white for a Facilitation or a Capability Crew, black for a Base, a Turf, a Forum or another Crew. Choosing the value the Base already holds SHALL add no undo step.

#### Scenario: The Base toolbar holds the font and text color buttons
- **WHEN** a Base is selected
- **THEN** the last two buttons of its toolbar are the font button and the text color button, with the test ids `text-font` and `text-color`, after the icon color button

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
