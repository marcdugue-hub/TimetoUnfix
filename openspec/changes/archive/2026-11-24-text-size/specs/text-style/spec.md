## ADDED Requirements

### Requirement: The text of an element may hold an imposed size

The system SHALL let every element that carries text — a Base, a Turf, a Crew, a Forum, a free shape of `shapes`, a Post-it, a free text, an avatar (its name), a Base drawn as a marker (its name, see `base-marker`) and a connector (its label) — hold an optional **imposed text size**: one whole number of document units, from **6 to 200**, that applies to the whole text of the element. A kind SHALL carry text when its definition has a text part (see `shape-definitions`), never by its key. The size SHALL be a choice of the element itself, like its font and its text color: never in the text of `rich-text`, never per selection, per paragraph or per mark, and the text format SHALL NOT change. The unit is the document unit, the one in which the sizes of today are given (8 is the size of the name of an avatar), so that a size is drawn as that many pixels at 100 % zoom and follows the zoom like the rest of the drawing. Headings SHALL keep their relative sizes: a heading 1 is twice and a heading 2 one and a half times the size of the paragraphs of the element, whatever that size is (see `rich-text`). The size SHALL be kept apart from the kind, the position, the size of the box, the text, the font, the text color, the fill, the disc color, the vertical alignment, the text box, the parent, the members and the place in the paint order of the element, and choosing one of them SHALL NOT change the others. A new element SHALL hold no imposed size. The core SHALL store and validate the value: a size below 6 or above 200 SHALL be brought back to the nearest bound and a size that is not whole SHALL be rounded to the nearest whole number, wherever it comes from.

#### Scenario: A new element holds no imposed size
- **WHEN** the user creates a Post-it, a Governance Crew, a rectangle, a free text, an avatar and a connector, and saves
- **THEN** no shape of `document.json` holds a `fontSize` field

#### Scenario: The size is not in the text
- **WHEN** a Post-it holds `**Plan**` and the user gives it the size 24
- **THEN** the text in the document is still `**Plan**` and the Post-it holds the size 24

#### Scenario: A size keeps the other fields of the element
- **WHEN** a Governance Crew with the label "Ops", the font Lora, the text color Violet and the bottom alignment receives the size 20
- **THEN** the Crew keeps its id, kind, position, size, label, font, text color and alignment, and only its text size changed

#### Scenario: The size applies to the whole text
- **WHEN** a Post-it holds three paragraphs, the user selects a word of the second one and types 20 in the size field of the open text
- **THEN** the paragraphs of the three are drawn at the size 20

### Requirement: The effective text size of an element follows one rule

The system SHALL compute the size at which the text of an element is drawn and measured with one rule, the same for the board, the editor of an open text, the measures that reach the core and the exports: the imposed size of the element when it holds one; otherwise the size the document gives to the family of the element, which no document gives yet (a later change adds it, and until then this step gives nothing); otherwise the behaviour of its kind as it is without this change, a fixed size or a fit to its box (see "With no imposed size every text keeps its size of today"). The rule SHALL read the definition of the kind, never its key. An element drawn at an imposed size SHALL be drawn at the same size on the board, in the open editor and in the exported file, with the same line breaks.

#### Scenario: The board, the editor and the export draw the same size
- **WHEN** a Post-it holding "Plan" has the size 24, the user opens its text, leaves it, and exports the page as SVG
- **THEN** "Plan" is drawn at 24 on the board, at 24 in the open editor, and at 24 in the SVG file

#### Scenario: An element with no size keeps the size of its kind
- **WHEN** a Post-it holding "Plan" has the size 24 and the user presses the Auto button of its toolbar
- **THEN** the Post-it holds no size and "Plan" is drawn at the size the fit of a Post-it gives it, as before the size was chosen

### Requirement: With no imposed size every text keeps its size of today

The system SHALL draw, measure and export the text of an element that holds no imposed size exactly as it did before this change: the label of a Base, a Turf, a Crew and a Forum fitted from 8 to 14, the name of an avatar and the name of a Base marker at 8, the label of a free shape fitted from 8 to 16, the Post-it fitted from 8 to 72 and grown in height when even 8 does not fit, the free text at 16 in the auto mode and fitted from 8 to 72 in the fit mode, and the label of a connector at 14. A document written before this change SHALL be drawn unchanged.

#### Scenario: An unFIX label is fitted as before
- **WHEN** the user creates a Governance Crew and types "Ops" in it
- **THEN** its label is drawn at 14 and the Crew holds no size

#### Scenario: The name of an avatar is drawn at 8 as before
- **WHEN** the user names an avatar "Alice"
- **THEN** "Alice" is drawn at 8 and the avatar holds no size

#### Scenario: The name of a Base marker is drawn at 8 as before
- **WHEN** a Base named "Sales" is reduced to a marker
- **THEN** "Sales" is drawn at 8 under its ring and the Base holds no size

#### Scenario: The label of a free shape is fitted as before
- **WHEN** the user creates a rectangle and types "Go" in it
- **THEN** its label is drawn at 16 and the rectangle holds no size

#### Scenario: An empty Post-it is drawn at 72 as before
- **WHEN** the user creates a Post-it
- **THEN** the font size of its text is 72 and the Post-it holds no size

#### Scenario: A free text is drawn at 16 as before
- **WHEN** the user types "Plan" in a free text
- **THEN** "Plan" is drawn at 16 and the free text holds no size

#### Scenario: The label of a connector is drawn at 14 as before
- **WHEN** the user opens the label of a connector, types "Yes" and presses Escape
- **THEN** "Yes" is drawn at 14 and the connector holds no size

### Requirement: An imposed text size is fixed and never fitted

The system SHALL draw the text of an element that holds an imposed size at that size, and SHALL NOT fit it to the box: the size SHALL stay the same when the text grows, when the box is resized and at every zoom, and the fit of "The measure and the fit follow the font" SHALL NOT apply to it; a change of font SHALL lay the text out again at the same size. When the text does not fit the box at that size, a kind whose text already grows its shape SHALL grow it through the rules of that kind — the Post-it and the free text in the fit mode in height (see `post-it` and `free-text`), the free text in the auto mode through the height of its wrapped text — and every other kind — the label of a Base, a Turf, a Crew, a Forum and a free shape, the name of an avatar, the name of a Base marker, the label of a connector — SHALL draw its text **beyond its box, visible and never clipped**, on the board and in the exports, without changing the size of the element (see `text-box`, `unfix-shapes`, `shapes`, `avatars` and `connectors`). An imposed size smaller than the box SHALL leave the rest of the box empty. Headings SHALL be drawn at their relative sizes of the imposed size.

#### Scenario: An imposed size does not change with the text
- **WHEN** a Post-it of the default size has the size 24 and the user types three more paragraphs in it
- **THEN** the text is still drawn at 24

#### Scenario: An imposed size does not change with the box
- **WHEN** a rectangle holding "Go" has the size 20 and the user resizes it to twice its width and height
- **THEN** "Go" is still drawn at 20

#### Scenario: A smaller size leaves room in the box
- **WHEN** a Value Stream Crew holding "Payments" has the size 10
- **THEN** "Payments" is drawn at 10 in its label area and the Crew keeps its size

#### Scenario: The headings stay relative to the imposed size
- **WHEN** a Post-it holds a heading 1, a heading 2 and a paragraph, and the user gives it the size 20
- **THEN** the heading 1 is drawn at 40, the heading 2 at 30 and the paragraph at 20

#### Scenario: A font change keeps the imposed size
- **WHEN** a Post-it holding "Plan" has the size 24 and the user gives it the font Caveat
- **THEN** "Plan" is drawn in Caveat at 24

### Requirement: The text size is chosen with minus, a field, plus and Auto

The system SHALL offer the text size through one **text size control**, carrying `data-testid="text-size"`, made of, in this order: a **minus** button (`text-size-minus`), a **numeric field** (`text-size-input`), a **plus** button (`text-size-plus`) and an **Auto** button (`text-size-auto`). The control SHALL be held by every toolbar that offers a font or a text color: the shape toolbar of a Crew, a Forum and a Turf (see `shape-toolbar`), the Base toolbar (see `base-toolbar`), the toolbar of a Post-it and of a free text (see `post-it` and `free-text`), the avatar toolbar (see `avatars`), and the formatting toolbar of an open text, the toolbar of an open avatar name and the short toolbar of an open connector label included (see `rich-text` and `avatars`), always right after the text color button; and by the composition palette for a selection of several elements (see "The text size applies to every selected element that carries text" and `selection-composition`). When the element holds a size, the field SHALL show it. When it holds none, the field SHALL be empty and SHALL show, as a greyed placeholder, the effective size at which the paragraphs of the text are drawn at that moment (the fitted size of a fitted text), so that minus and plus start from it. The step SHALL be 1 and the bounds 6 and 200. Each press on minus or plus SHALL set the size of the element to the shown value, or the placeholder, less or plus one, kept within the bounds; plus SHALL be disabled when the shown value is 200 and minus when it is 6, and a press on a disabled button SHALL change nothing. A value typed in the field SHALL be applied when the user presses Enter or when the field loses the focus, rounded to a whole number and brought back within 6 and 200; an empty field, or a text that is not a number, SHALL change nothing and SHALL show the current value again. Escape in the field SHALL cancel the typing, show the current value again and keep the selection, the open text and the toolbar as they were. Keys typed in the field SHALL go to the field only: no shortcut of the board and no key of an open text SHALL act on them. The Auto button SHALL remove the imposed size, which draws the text at the size of its kind again, and SHALL expose with `aria-pressed` whether the element holds no size. Applying the value the element already holds, or Auto on an element that holds none, SHALL change nothing and SHALL add no undo step (see `undo-redo`). A choice SHALL apply at once, whether the text is open for editing or not, and SHALL be visible at once in the drawing and in the editor. The buttons SHALL have an accessible name and a tooltip in the language of the interface and no visible word (the Auto button shows a pictogram), the field SHALL have an accessible name, and the only text the control draws is the number of the field or its placeholder. A press on the control SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. The control SHALL be reachable and operable with the keyboard (Tab, then Enter or Space on a button).

#### Scenario: The field shows the imposed size
- **WHEN** a Post-it with the size 24 is selected
- **THEN** the field of its toolbar shows 24 and the Auto button is not pressed

#### Scenario: The placeholder shows the effective size
- **WHEN** the user creates a Post-it, leaves its text empty and selects it
- **THEN** the field of its toolbar is empty, its placeholder is 72, and the Auto button is pressed

#### Scenario: Typing a size imposes it
- **WHEN** a Governance Crew holding "Ops" is selected and the user types 20 in the field and presses Enter
- **THEN** the label is drawn at 20, the Crew holds the size 20 and is still selected, and the field shows 20

#### Scenario: A typed size is applied when the field loses the focus
- **WHEN** a Post-it is selected, the user types 30 in the field and presses Tab
- **THEN** the Post-it holds the size 30

#### Scenario: A typed size is brought back within the bounds
- **WHEN** a Post-it is selected and the user types 300 and presses Enter, then types 2 and presses Enter, then types 12.6 and presses Enter
- **THEN** the Post-it holds the size 200, then 6, then 13

#### Scenario: A text that is not a number changes nothing
- **WHEN** a Post-it with the size 24 is selected, the user empties the field and presses Enter, then types "abc" and presses Enter
- **THEN** the Post-it still holds the size 24, the field shows 24 both times, and no undo step was added

#### Scenario: Escape cancels the typing
- **WHEN** a Post-it with the size 24 is selected, the user types 40 in the field and presses Escape
- **THEN** the field shows 24, the Post-it still holds the size 24 and is still selected, and no undo step was added

#### Scenario: Plus and minus step by one
- **WHEN** a Post-it with the size 24 is selected and the user presses plus twice, then minus once
- **THEN** the Post-it holds the size 26, then 25, and the field shows each value

#### Scenario: Minus starts from the placeholder
- **WHEN** the user creates a Post-it with no text, selects it and presses minus
- **THEN** the Post-it holds the size 71 and the field shows 71

#### Scenario: Plus stops at 200
- **WHEN** a Post-it with the size 199 is selected and the user presses plus twice
- **THEN** the Post-it holds the size 200, the plus button is disabled, and the second press added no undo step

#### Scenario: Minus stops at 6
- **WHEN** a Post-it with the size 7 is selected and the user presses minus twice
- **THEN** the Post-it holds the size 6, the minus button is disabled, and the second press added no undo step

#### Scenario: Auto goes back to the fit
- **WHEN** a Post-it holding "Plan" has the size 24, is selected, and the user presses Auto
- **THEN** the Post-it holds no size, "Plan" is fitted again to the Post-it, the field is empty with the fitted size as its placeholder, and the Auto button is pressed

#### Scenario: A key typed in the field does not reach the board
- **WHEN** a Post-it with the size 24 is selected, the user puts the focus in the field and presses Backspace twice, then Escape
- **THEN** the Post-it is still in the document and still selected, and it still holds the size 24

#### Scenario: A size chosen while editing shows at once
- **WHEN** the user types "Plan" in an open Post-it, presses plus in the formatting toolbar, then types "s"
- **THEN** the text in the editor is drawn one size larger at once, the Post-it is still open, and its text is "Plans"

#### Scenario: The control has no visible word
- **WHEN** a Post-it with no size is selected
- **THEN** the minus, plus and Auto buttons and the field each have an accessible name, the buttons have a tooltip, and the only text of the control is the placeholder of the field

#### Scenario: A press on the control keeps the selection
- **WHEN** a Governance Crew is selected and the user presses its plus button
- **THEN** the Crew is still the only selected shape and its toolbar is still shown

### Requirement: The text size applies to every selected element that carries text

When the selection holds two or more units (see `groups`), the members of a selected group counting as selected elements, and at least one of them carries text, the system SHALL show the text size control in the composition palette (see `selection-composition`), and the control SHALL apply to every selected element that carries text, leaving the others unchanged. The field SHALL show the size those elements share when they all hold the same size; when none holds a size and they are all drawn at the same effective size, the field SHALL be empty with that size as its placeholder; otherwise the field SHALL be empty with the placeholder **—**. A typed value SHALL give that size to every one of them. Minus and plus SHALL step each of them from its own size, or from its own effective size when it holds none, kept within 6 and 200; plus SHALL be disabled only when every one of them is at 200, and minus only when every one is at 6. Auto SHALL remove the size of every one of them and SHALL be shown as pressed when none holds a size. Each of these gestures SHALL be one undo step for the whole selection (see `undo-redo`), and SHALL add none when it changes no element.

#### Scenario: A typed size applies to every selected element
- **WHEN** the user selects a Post-it and a Governance Crew, types 20 in the field of the composition palette and presses Enter
- **THEN** both hold the size 20 and both texts are drawn at 20

#### Scenario: Different sizes show a dash
- **WHEN** the user selects a Post-it with the size 20 and a Post-it with the size 30
- **THEN** the field of the composition palette is empty and its placeholder is "—"

#### Scenario: A shared size is shown
- **WHEN** the user selects two Post-its that both hold the size 20
- **THEN** the field of the composition palette shows 20

#### Scenario: Plus steps each element from its own size
- **WHEN** the user selects a Post-it with the size 20 and a Post-it with the size 30 and presses plus
- **THEN** the first holds the size 21 and the second the size 31

#### Scenario: Auto clears every selected element
- **WHEN** the user selects a Post-it with the size 20 and a Governance Crew with the size 30 and presses Auto
- **THEN** neither holds a size, and both texts are drawn at the size of their kind

#### Scenario: An element without text is left alone
- **WHEN** the user selects a Post-it and an image, types 20 in the field of the composition palette and presses Enter
- **THEN** the Post-it holds the size 20 and the image is unchanged

#### Scenario: No control for a selection without text
- **WHEN** the user selects two images
- **THEN** the composition palette holds no text size control

#### Scenario: The members of a selected group take the size
- **WHEN** a group holds two Post-its, the user selects the group and Shift-clicks a third Post-it, types 18 in the field of the composition palette and presses Enter
- **THEN** the three Post-its hold the size 18

### Requirement: The text size travels with its element

The system SHALL copy the imposed size of an element with it: a copy and paste, a cut and paste and a duplicate SHALL give the new element the size of the original, and an element with no size SHALL be pasted with no size. The size SHALL be saved and opened with the element (see `document-file`).

#### Scenario: Copy and paste keep the size
- **WHEN** a Post-it holding "Plan" has the size 24, the user copies it and pastes it
- **THEN** the pasted Post-it holds the size 24 and "Plan" is drawn at 24 in it

#### Scenario: Duplicate keeps the size
- **WHEN** a Governance Crew has the size 20 and the user duplicates it
- **THEN** the copy holds the size 20

#### Scenario: A pasted element with no size holds none
- **WHEN** the user copies a Post-it that holds no size and pastes it
- **THEN** the pasted Post-it holds no size
