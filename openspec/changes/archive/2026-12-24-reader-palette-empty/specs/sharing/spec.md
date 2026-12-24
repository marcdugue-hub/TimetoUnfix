## MODIFIED Requirements

### Requirement: A guest is offered the Participants column of its page

The server SHALL send a guest and a reader the tool set of each page they receive, both columns, in the welcome and in the patches it relays (see "A participant of a link receives only its pages"), and SHALL relay a change of the tool set of a shared page to them as it relays a background; a change of the tool set of a page they do not receive SHALL NOT be sent to them. A page joined as a guest SHALL offer the families of the Participants column of the current page (see `icon-toolbar`, "The palette offers the families of the tool set of the current page"), and SHALL follow a change of it at once, with no reload and with the armed tool of a family that becomes hidden disarmed. A reader SHALL be offered no family whatever the columns (see `icon-toolbar`, "A reader is offered no palette"). A guest SHALL keep editing the elements of its shared pages within its rights, whatever the tool set (see `icon-toolbar`, "Existing elements stay editable whatever the tool set").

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
