## ADDED Requirements

### Requirement: Each page has a background color

The system SHALL give every page a background color of its own, held by the page and not by the document. A page that holds no background color SHALL have the **default background**, the board grey `#f2f2f2` (V1, `unfix/02-lire-le-schema.md`), so that a document written before this change, and every page of it, reads and draws exactly as before. A page's background color SHALL be a color `#rrggbb` in lower case, or the default; a page set to a color equal to `#f2f2f2` without a reference to a document color SHALL hold no background color, that is the default. The board SHALL draw the current page on its background color: the whole area of the board under every shape, the grid and the shadows, at every pan and zoom; a switch of page, an undo or a redo that makes another page current, a New and an Open SHALL show the background of the page that becomes current at once. Creating a page (see "Creating a page") SHALL give the new page the background color of the page that was current when it was created, with its reference to a document color when it has one (see "A background chosen among the document colors follows its slot"); duplicating a page (see "Duplicating a page") SHALL give the copy the background color and the reference of the page it copies, whatever page is current. A page's background color SHALL change nothing in the shapes, the texts or their colors: no text color is adapted to a dark background. The page list draws no preview of a page, so the background color is shown on the board only.

#### Scenario: A new document has the default background
- **WHEN** the board is opened on a new document
- **THEN** the board is drawn on `#f2f2f2` and the page holds no background color

#### Scenario: Switching page shows its background
- **WHEN** the first page has the background `#ffe2df`, the second page has the default background, and the user switches from the first page to the second and back
- **THEN** the board is drawn on `#f2f2f2` on the second page and on `#ffe2df` again on the first

#### Scenario: A created page takes the background of the current page
- **WHEN** the current page has the background `#d6edfe` and the user creates a page from the page list
- **THEN** the new page is current and the board is drawn on `#d6edfe`, and the first page still has `#d6edfe`

#### Scenario: A duplicated page keeps its own background
- **WHEN** the page "Today" has the background `#ffe2df` and is current, the page "Target" has the background `#ece5fe`, and the user duplicates "Target" from its menu of actions
- **THEN** the page "Target copy" is current and the board is drawn on `#ece5fe`, and "Today" still has `#ffe2df`

#### Scenario: A background changes no text color
- **WHEN** a Post-it holds the text "Plan" in the default text color and the user gives its page the background `#000000`
- **THEN** the text of the Post-it is drawn in the color it had before

### Requirement: Setting the background color of a page from its menu

The system SHALL open, when the user chooses **Background color…** in the menu of actions of a page row (see "Each page row has a menu of six actions"), a dialog inside the page, modal, named after that page (see `i18n`), that sets the background color of that page, whether or not it is current. The dialog SHALL hold, in this order: a **Default** swatch, drawn `#f2f2f2`; the three neutrals and the twelve light tones of the shared palette (see `shape-toolbar`), in the order of the fill picker, each named by its palette name; the **Document colors** row of the filled slots of the document colors (see `document-properties`), in slot order, each named by its name or, with no name, its hex, shown only when a slot is filled; a **free color**, made of a swatch that opens the system color chooser and a hex field that holds the current color of the page as `#rrggbb`; and a Close button. The swatch of the current background SHALL be pressed (`aria-pressed="true"`) and no other: Default for a page with the default background, the swatch of the slot for a background that references a document color, otherwise the palette swatch of the same hex, or none when the color is not in the palette. Pressing a swatch SHALL set the background of the page to its color (Default to the default) and close the dialog. The system color chooser SHALL set the background when the user confirms a color in it, and close the dialog. The hex field SHALL be applied with Enter: a hex `#` followed by six hexadecimal digits, spaces at both ends removed and read in lower case, SHALL set the background and close the dialog; any other text SHALL be refused, with the message "Enter a color as #rrggbb." beside the field (see `i18n`), the field marked invalid (`aria-invalid="true"`, the message linked by `aria-describedby`), the background unchanged, no step recorded, and the dialog left open; editing the field again SHALL remove the message. Escape and the Close button SHALL close the dialog and change nothing. Each change of a background SHALL be **one undo step** (see "Changing the background color of a page is one undo step" in `undo-redo`); a choice of the color, or of the reference, that the page already holds SHALL change nothing and SHALL record no step. Setting the background of a page that is not current SHALL NOT switch page. The focus SHALL be on the pressed swatch when the dialog opens; Tab and Shift+Tab SHALL move through the controls of the dialog and stay in it, Enter and Space SHALL press a swatch, and every control SHALL show a visible focus indicator. While the dialog is open the board SHALL be silent, as under every modal dialog of the page. After the dialog closes, the page list SHALL still be open and the focus SHALL be on the row of the page whose background the dialog set. The dialog SHALL be exposed as a dialog with its name, each swatch as a button with its name and its `aria-pressed`, the Document colors row as a group named "Document colors", and the hex field as a text box with its name; its texts SHALL have a contrast ratio of at least 4.5:1 against their background, and its focus indicator at least 3:1 (WCAG 2.1 AA).

#### Scenario: The background dialog opens from the menu of actions
- **WHEN** the user opens the menu of actions of the row "Page 1" and chooses Background color…
- **THEN** a dialog named after "Page 1" is shown with a Default swatch, three neutral swatches, twelve light tone swatches, no Document colors row, a free color swatch, a hex field holding `#f2f2f2` and a Close button, the Default swatch is pressed and has the focus, and the menu of actions is closed

#### Scenario: Choosing a light tone colors the board
- **WHEN** the user opens the background dialog of the current page and presses the swatch "Light blue"
- **THEN** the dialog is closed, the board is drawn on `#d6edfe`, the page list is open with the focus on the row of the page, and the history holds one more step

#### Scenario: Default gives back the board grey
- **WHEN** the current page has the background `#d6edfe`, the user opens its background dialog and presses Default
- **THEN** the board is drawn on `#f2f2f2` and the page holds no background color

#### Scenario: The current background is pressed
- **WHEN** the current page has the background `#ece5fe` and the user opens its background dialog
- **THEN** the swatch "Light violet" is pressed, has the focus, and no other swatch is pressed, and the hex field holds `#ece5fe`

#### Scenario: A free hex is applied
- **WHEN** the user opens the background dialog of the current page, replaces the text of the hex field with ` #1F2A44 ` and presses Enter
- **THEN** the dialog is closed, the board is drawn on `#1f2a44`, and the history holds one more step

#### Scenario: An invalid hex is refused
- **WHEN** the user opens the background dialog of the current page, types `#12345` in the hex field and presses Enter
- **THEN** the message "Enter a color as #rrggbb." is shown beside the field, the field is marked invalid, the dialog is still open, the board is still drawn on `#f2f2f2`, and the history holds no new step

#### Scenario: Editing the hex removes the message
- **WHEN** the message of an invalid hex is shown and the user types a character in the field
- **THEN** the message is gone and the field is no longer marked invalid

#### Scenario: The color chooser applies its color
- **WHEN** the user opens the background dialog of the current page and confirms the color `#336699` in the system color chooser of the free color
- **THEN** the dialog is closed, the board is drawn on `#336699`, and the history holds one more step

#### Scenario: The background of another page is set without switching
- **WHEN** "Page 1" is current and the user sets the background of "Page 2" to "Light red" from the menu of actions of its row
- **THEN** "Page 1" is still current and drawn on `#f2f2f2`, and switching to "Page 2" shows the board on `#ffe2df`

#### Scenario: Escape closes the background dialog without a change
- **WHEN** the user opens the background dialog of the current page and presses Escape, then opens it again and presses Close
- **THEN** the dialog is closed both times, the board is still drawn on `#f2f2f2`, the history holds no new step, and the page list is open with the focus on the row of the page

#### Scenario: Choosing the current background adds no step
- **WHEN** the current page has the background `#d6edfe`, the user undoes a step, opens the background dialog and presses "Light blue", and then presses redo
- **THEN** the background is still `#d6edfe` and the redo brings the undone step back

#### Scenario: The background dialog works with the keyboard
- **WHEN** the user opens the background dialog of the current page with the keyboard from the menu of actions, presses Tab until the swatch "Light green" has the focus and presses Enter
- **THEN** the board is drawn on `#d9f2d3` and the focus is on the row of the page

#### Scenario: The background dialog shows the document colors
- **WHEN** slot 1 holds `#0a7f5c` named "Brand" and slot 4 holds `#c0392b`, and the user opens the background dialog of the current page
- **THEN** after the light tones the dialog holds a group named "Document colors" with two swatches named "Brand" and "#c0392b", in that order

#### Scenario: The background dialog exposes its roles and names
- **WHEN** the user opens the background dialog of the page "Target"
- **THEN** it is a dialog named after "Target", each swatch is a button with a name and `aria-pressed`, the hex field is a text box named "Hex code", and the dialog is modal: a press on the board behind it selects nothing

### Requirement: A background chosen among the document colors follows its slot

The system SHALL record, when the user sets the background of a page with a swatch of the Document colors row of the background dialog, the hex of that slot as the background color of the page together with a **reference** to the slot, as an element does (see "A document color picked for an element follows its slot" in `shape-toolbar`). Every other choice of the dialog — Default, a palette swatch, the color chooser and the hex field, even with the hex of a slot — SHALL remove the reference. When an Apply of the Properties dialog changes the hex of a slot (see "Applying the document colors is one undo step that recolors the elements" in `document-properties`), every page of the document whose background references that slot SHALL take the new hex, keeping its reference, in the same undo step as the elements that follow the slot; when the slot becomes empty, every page that references it SHALL keep its background color and lose its reference. A page whose background holds the hex of a slot without a reference SHALL NOT follow it. A background that references a slot whose hex is `#f2f2f2` SHALL be kept as that color with its reference, and not read as the default.

#### Scenario: Choosing a document color references its slot
- **WHEN** slot 2 holds `#336699` and the user presses its swatch in the background dialog of the current page, and opens the dialog again
- **THEN** the board is drawn on `#336699`, and the swatch of slot 2 is pressed in the dialog and no other

#### Scenario: Changing the slot recolors the background of every page that references it
- **WHEN** slot 2 holds `#336699`, the backgrounds of "Page 1" and "Page 2" reference it, "Page 1" is current, and the user sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the board is drawn on `#aa3300`, "Page 1" is still current, and switching to "Page 2" shows the board on `#aa3300`

#### Scenario: Clearing the slot keeps the background
- **WHEN** the background of the current page references slot 2, which holds `#336699`, and the user clears slot 2 in the Properties dialog and presses Apply, then sets a new slot 2 to `#aa3300` and presses Apply
- **THEN** the board is drawn on `#336699` after both

#### Scenario: Another choice drops the reference
- **WHEN** the background of the current page references slot 2, the user presses "Light red" in its background dialog, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the board is still drawn on `#ffe2df`

#### Scenario: A matching hex without a reference does not follow the slot
- **WHEN** slot 2 holds `#336699`, the user sets the background of the current page to `#336699` with the hex field, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the board is still drawn on `#336699`

### Requirement: Each page row has a menu of six actions

The system SHALL give every page row of the page list a "..." button, always visible, that opens a menu of the actions of that page next to the row, holding in this order: **Rename**, **Duplicate**, **Background color…**, **Delete**, **Move up** and **Move down**. Pressing an action SHALL apply it to the page of the row, whether or not that page is current, and SHALL close the menu of actions, leaving the page list open; Background color… applies by opening the background dialog of that page (see "Setting the background color of a page from its menu"). The menu of actions SHALL close on Escape, which puts the focus back on its "..." button, and on a press outside it. Opening the menu of actions SHALL NOT switch page. An action that cannot apply SHALL be disabled (`aria-disabled="true"`), SHALL do nothing when pressed, and SHALL say why in its tooltip.

#### Scenario: The menu of actions lists six actions
- **WHEN** a document holds three pages and the user presses the "..." button of the second row
- **THEN** a menu of actions opens next to that row with Rename, Duplicate, Background color…, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: Escape closes the menu of actions only
- **WHEN** the menu of actions of a row is open and the user presses Escape
- **THEN** the menu of actions is closed, the page list is still open, and the focus is on the "..." button of that row

## MODIFIED Requirements

### Requirement: The page control and its list are accessible

The system SHALL expose the page control and its list to assistive technology: the control is a button with `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` naming the list; the list is a menu named "Pages"; each page row is a menu item radio named by the name of its page, with `aria-checked`; each "..." button is a menu item named "Actions for <name>" in English and "Actions de <name>" in French, with `aria-haspopup="menu"` and `aria-expanded`; the menu of actions is a menu whose six actions are menu items, a disabled one carrying `aria-disabled="true"`; the row "Create a new page" is a menu item; the rename field is a text box named "Page name". The text of the control, of every row and of every enabled action SHALL have a contrast ratio of at least 4.5:1 against its background, the highlighted row included, and the focus indicator and the pictograms SHALL have a contrast ratio of at least 3:1 against what surrounds them (WCAG 2.1 AA).

#### Scenario: The roles and the names are exposed
- **WHEN** a document holds the pages "Today" and "Target", "Today" is current, and the user opens the page list and the menu of actions of "Target"
- **THEN** the control is a button with `aria-haspopup="menu"`, `aria-expanded="true"` and `aria-controls` naming the list; the list is a menu named "Pages"; the rows are menu item radios named "Today" and "Target", "Today" checked; the "..." button of "Target" is named "Actions for Target" with `aria-expanded="true"`; the menu of actions holds six menu items; and the row "Create a new page" is a menu item

#### Scenario: The colors meet WCAG AA
- **WHEN** the page list is open with the current row highlighted and the focus on another row
- **THEN** the text of the control, of each row and of each enabled action has a contrast ratio of at least 4.5:1 against its background, and the focus indicator has a contrast ratio of at least 3:1 against the background of the list

### Requirement: The page list shows every page and a create row

The system SHALL open, when the page control is pressed, a dropdown page list under the control, drawn over the board, exposed as a menu named "Pages". The list SHALL hold one row per page of the document, in the order of the document, each showing the name of its page and a "..." button that opens the actions of that page (see "Each page row has a menu of six actions"), and after them one last row, "Create a new page", with a plus pictogram from `assets/pictos/`. The row of the current page SHALL be checked (`aria-checked="true"`) and highlighted with a background that differs from the other rows; every other page row SHALL be unchecked. The list SHALL follow the document while it is open: a creation, a duplication, a rename, a deletion, a reorder, an undo or a redo is shown at once. The list SHALL close on Escape, which puts the focus back on the control, on Tab, on a press outside the list and the control, and on a press on the control; a press outside that closes the list then acts as it would with the list closed. Every command of the list SHALL leave it open. When the window is too short to show every row, the list SHALL scroll and stay inside the window. Opening and closing the list SHALL change nothing in the document, the selection, the camera, the armed tool or the history.

#### Scenario: The list shows all the pages and the create row
- **WHEN** a document holds the pages "Today", "Target" and "Detail" and the user presses the page control
- **THEN** the page list is shown, `aria-expanded` of the control is `true`, the list holds three page rows named "Today", "Target" and "Detail" in that order, each with a "..." button, and then a last row "Create a new page"

#### Scenario: The row of the current page is checked and highlighted
- **WHEN** "Target" is the current page of three and the user opens the page list
- **THEN** the row of "Target" is checked and its background differs from the background of the two other rows, which are unchecked

#### Scenario: Escape closes the list
- **WHEN** the page list is open and the user presses Escape
- **THEN** the list is closed, `aria-expanded` of the control is `false`, and the focus is on the control

#### Scenario: A press outside closes the list
- **WHEN** the page list is open and the user presses the empty board
- **THEN** the list is closed

#### Scenario: A second press on the control closes the list
- **WHEN** the page list is open and the user presses the page control
- **THEN** the list is closed and `aria-expanded` of the control is `false`

#### Scenario: Opening the list changes nothing
- **WHEN** a Base is selected, the user opens the page list and closes it with Escape
- **THEN** the Base is still selected, and the document, the camera and the history are as they were

#### Scenario: A long list scrolls inside the window
- **WHEN** the window is 480 pixels high, the document holds twenty pages and the user opens the page list
- **THEN** the list is inside the window, and scrolling it shows the row "Create a new page"

## REMOVED Requirements

### Requirement: Each page row has a menu of its actions

**Reason**: The menu gains a sixth action, Background color…, and the scenario that counted five actions no longer holds; the requirement is replaced by "Each page row has a menu of six actions", which keeps every other rule of the menu.

**Migration**: The tests of this requirement move to the describe "Each page row has a menu of six actions": "The menu of actions lists five actions" becomes "The menu of actions lists six actions", and "Escape closes the menu of actions only" keeps its name and its steps.
