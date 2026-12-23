## ADDED Requirements

### Requirement: A guest is offered the Participants column of its page

The server SHALL send a guest and a reader the tool set of each page they receive, both columns, in the welcome and in the patches it relays (see "A participant of a link receives only its pages"), and SHALL relay a change of the tool set of a shared page to them as it relays a background; a change of the tool set of a page they do not receive SHALL NOT be sent to them. A page joined as a guest SHALL offer the families of the Participants column of the current page (see `icon-toolbar`, "The palette offers the families of the tool set of the current page"), and SHALL follow a change of it at once, with no reload and with the armed tool of a family that becomes hidden disarmed. A reader SHALL be offered no family whatever the columns (see `icon-toolbar`, "A reader is offered no creation tool"). A guest SHALL keep editing the elements of its shared pages within its rights, whatever the tool set (see `icon-toolbar`, "Existing elements stay editable whatever the tool set").

#### Scenario: A guest's palette follows the Participants column
- **GIVEN** a signed-in owner on its board of one page "Today", and a guest who joined with the guest link sharing "Today"
- **WHEN** the owner turns the Diagram and unFIX switches of the Participants column off in the Tools dialog of "Today"
- **THEN** the guest's palette shows the Facilitation tools group only, and the owner's palette still shows its seven groups

#### Scenario: A guest joins with the Participants column of its page
- **GIVEN** a signed-in owner on its board of one page "Today" that hides the Common family in its Participants column
- **WHEN** a guest joins with the guest link sharing "Today"
- **THEN** the guest's palette shows no Post-it tile, no Text tile and no Import image button, and shows the Shapes group

#### Scenario: The armed tool of a guest is disarmed by the owner
- **GIVEN** a signed-in owner and a guest on its board of one page "Today", the guest having armed the rectangle tool
- **WHEN** the owner turns the Diagram switch of the Participants column off in the Tools dialog of "Today", and the guest clicks the empty board
- **THEN** the guest's page shows no pressed tile and no rectangle is created on either page

#### Scenario: A guest still edits an element of a hidden family
- **GIVEN** a signed-in owner and a guest on its board of one page "Today" holding a rectangle, "Today" hiding the Diagram family in its Participants column
- **WHEN** the guest drags the rectangle 100 pixels to the right
- **THEN** the rectangle is 100 units further right on both pages

#### Scenario: A change of the tool set of an unshared page is not relayed
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", and a guest who joined with the guest link sharing "Today"
- **WHEN** the owner turns the Diagram switch of the Participants column of "Target" off
- **THEN** the guest receives a patch with the next sequence number and no operation

### Requirement: Only an owner changes the tool set of a page

The server SHALL refuse with `forbidden`, as it refuses every page operation of a guest or a reader (see "Page operations travel as patch operations" in `pages`), a patch from a guest or a reader that changes the tool set of a page, shared or not, and SHALL apply and relay it from an owner, a co-owner included. A refused patch SHALL change nothing on the server or on any page, and the page that sent it SHALL be given back the board as it is. The server SHALL read the tool set that a patch carries — the `hidden` member of a change of the tool set and the `hiddenTools` member of a created or duplicated page — with the lenient reading of the file (see `document-file`, "The tool set of a page travels in the file"), as it reads the `path` and the `waypoints` of a connector: a member that is not an object and a column that is not a list read as hiding nothing, a name that is not one of the four families is dropped, and the rest of the patch applies; it SHALL store the tool set with the document and send it to every participant of the page, including one who joins later.

#### Scenario: The server refuses a change of the tool set from a guest
- **GIVEN** an owner A on its board "a" of one page "Today", and a guest joined with the guest link sharing "Today"
- **WHEN** the guest sends a patch that hides the Diagram family in the Owner column of "Today"
- **THEN** the server answers `forbidden`, the stored document still offers every family on "Today", and A receives nothing

#### Scenario: The server refuses a change of the tool set from a reader
- **GIVEN** an owner A on its board "a" of one page "Today", and a reader joined with the reader link sharing "Today"
- **WHEN** the reader sends a patch that hides the unFIX family in the Participants column of "Today"
- **THEN** the server answers `forbidden` and the stored document still offers every family on "Today"

#### Scenario: A co-owner changes the tool set
- **GIVEN** two signed-in owners Ada and Cy of the board "a" of one page "Today"
- **WHEN** Cy turns the Common switch of the Owner column off in the Tools dialog of "Today"
- **THEN** the palette of Ada shows no Post-it tile, and the stored document hides the Common family in the Owner column of "Today"

#### Scenario: The server reads an unreadable tool set leniently
- **GIVEN** an owner A on its board "a" of one page "Today"
- **WHEN** A sends a patch that changes the tool set of "Today" with `"hidden": {"owner": ["diagram", "laser", 3], "participants": "unfix"}`
- **THEN** the patch is accepted, and the tool set relayed and stored for "Today" hides the Diagram family in its Owner column and nothing in its Participants column

#### Scenario: The server keeps the tool set of a created page for a later participant
- **GIVEN** an owner A on its board "a" shared with a guest link that shares every page
- **WHEN** A sends a patch that creates the page "Target" hiding the unFIX family in its Participants column, and a guest joins afterwards
- **THEN** the welcome of the guest holds "Target" with the unFIX family hidden in its Participants column
