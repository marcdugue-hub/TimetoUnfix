## REMOVED Requirements

### Requirement: A reader is offered no creation tool
**Reason**: The owner reversed the coordinator decision of change `page-tool-sets` that kept the Legend and Cards buttons for a reader; the scenario "A reader keeps the Legend and Cards buttons" is false, and OpenSpec cannot drop or rename one scenario of a MODIFIED requirement.
**Migration**: The requirement is added again below as "A reader is offered no palette" (the references of `pages` and `sharing` are updated by their deltas in this change); "A reader sees no creation tool" is kept unchanged and "A reader keeps the Legend and Cards buttons" is replaced by "A reader's palette is not drawn when the unFIX family is hidden".

## ADDED Requirements

### Requirement: A reader is offered no palette

A page joined to an online board as a reader, and a page in a view-only mode (the phone class), SHALL be offered no family whatever the tool set: no tile, no Legend button, no Cards button, no Import image button, no Presentation button, no connection handle and no touch toolbar. The palette SHALL not be drawn at all for a reader: no Facilitation tools group left alone, no empty panel. A phone SHALL keep showing no palette.

#### Scenario: A reader sees no creation tool
- **GIVEN** a signed-in owner on its board of one page offering every family, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board and the reader clicks a rectangle of the page
- **THEN** the reader's palette shows no tile and no Import image button, and the reader's page draws no connection handle

#### Scenario: A reader's palette is not drawn
- **GIVEN** a signed-in owner on its board of one page offering every family, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's page draws no palette, no Facilitation tools group, no Legend button and no Cards button, and the cards dialog is not open

#### Scenario: A reader's palette is not drawn when the unFIX family is hidden
- **GIVEN** a signed-in owner on its board of one page whose tool set hides the unFIX family in both columns, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's page draws no palette, no Legend button and no Cards button

### Requirement: A reader keeps what it reads and moves with

A reader SHALL still see the legend and the cards already placed on the board, which are shapes like the others: only the buttons that insert or find them are gone. It SHALL still switch among its pages, zoom and pan, select existing elements as before, and the zoom cluster SHALL keep what it shows a reader today. A guest and an owner SHALL be unchanged: the tool set of the page still decides which of the Legend and Cards buttons they are offered (see `pages`).

#### Scenario: A reader still sees the legend and the cards of the board
- **GIVEN** a signed-in owner on its board of one page who pressed the Legend button and added one card from the cards dialog, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's page draws the legend and the card, and draws no palette

#### Scenario: A reader keeps its page list and its zoom cluster
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", and a reader who joined with the reader link
- **WHEN** the reader's page shows the board, and the reader chooses "Target" in the page list
- **THEN** the reader's page shows "Target", the zoom cluster is drawn with the Hand tool button, and the page draws no palette

#### Scenario: A guest keeps the Legend and Cards buttons its tool set offers
- **GIVEN** a signed-in owner on its board of one page offering every family, and a guest who joined with the guest link
- **WHEN** the guest's page shows the board, and the owner then turns the unFIX switch of the Participants column off in the Tools dialog of the page
- **THEN** the guest's palette first holds the Legend and the Cards buttons in its Facilitation tools group, and after the owner's change holds neither

### Requirement: The lost connection is not a view-only mode

The lost-connection read-only state of `online-client` is not a view-only mode for the rules of the palette: the session SHALL keep its column, and so its palette, while it reconnects.

#### Scenario: A guest keeps its palette while it reconnects
- **GIVEN** a signed-in owner on its board of one page offering every family, and a guest who joined with the guest link
- **WHEN** the guest's connection to the server is lost and the page shows its read-only state
- **THEN** the guest's palette is still drawn with the groups its tool set offers until the connection is back
