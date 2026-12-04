# Spec Delta

## MODIFIED Requirements

### Requirement: The server enforces the roles of the participants

The server SHALL give every participant one role on the document it joins: owner, guest or reader, and to a guest or a reader the list of the pages shared with it; the owner role comes from a signed-in owner of the document (spec `owner-auth`), the guest and reader roles from a link of the document (spec `sharing`), or from the join address only under `trust_address_roles`. An owner's patch SHALL be accepted whatever it changes. A reader's patch SHALL be refused. A guest's patch SHALL be refused whole when one of its operations touches a page not shared with the guest, creates, deletes, renames, moves or changes the background of a page, or changes a document setting, the document colours or the document properties; a guest's changes of shapes and groups on a shared page SHALL be accepted, and its changes of the presentation sequence only as spec `sharing` allows ("A guest changes the slides of its own frames only"). A refused patch gets the error `forbidden` and the board back, as in "The server validates every patch".

#### Scenario: A reader's patch is refused
- **GIVEN** an owner and a reader on "a"
- **WHEN** the reader sends a patch that puts a Post-it
- **THEN** the reader receives the error `forbidden` then the board, and the owner receives nothing

#### Scenario: A guest changes a shape of a shared page
- **GIVEN** an owner and a guest on "a", the first page shared with the guest
- **WHEN** the guest sends a patch that puts a Post-it on the first page
- **THEN** the patch is numbered and both receive it

#### Scenario: A guest's patch on a page not shared is refused
- **GIVEN** an owner and a guest on "a", a document of two pages, only the first shared with the guest
- **WHEN** the guest sends a patch that puts a Post-it on the second page
- **THEN** the guest receives the error `forbidden` then the board, and the owner receives nothing

#### Scenario: A guest's page creation is refused
- **GIVEN** an owner and a guest on "a"
- **WHEN** the guest sends a patch that creates a page
- **THEN** the guest receives the error `forbidden` then the board, and the document still holds one page

#### Scenario: A guest's document setting is refused
- **GIVEN** an owner and a guest on "a"
- **WHEN** the guest sends a patch that changes the settings of the document
- **THEN** the guest receives the error `forbidden` then the board, and the settings do not change

#### Scenario: An owner creates a page and changes a setting
- **GIVEN** an owner on "a"
- **WHEN** the owner sends a patch that creates a page and changes the settings of the document
- **THEN** the patch is numbered and the document holds two pages and the new settings
