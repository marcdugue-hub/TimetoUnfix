## ADDED Requirements

### Requirement: An owner imports a .ttufx file as a new board

The documents page SHALL hold an "Import a board" button that lets a signed-in owner choose a `.ttufx` file. The page SHALL check the file with the codec in the browser, the checks of the desktop Open (spec `document-file`, "Files that are refused"), and show a refused file's message without sending it. The server SHALL check the file again with the same codec: a request without a valid session, its `X-CSRF-Token` and the server's `Origin` SHALL be answered 403 `forbidden`; these checks SHALL be made before the body is read; a body larger than `max_import_bytes` of its configuration (default 104 857 600) 413 `too-large`, without ever holding more than that limit in memory; an archive listing more entries than `max_import_entries` (default 10 000) or unpacking to more than `max_import_unpacked_bytes` (default 268 435 456) 400 `too-large-unpacked`; a file the codec refuses 400 `invalid-file` (400 `too-new` for a newer format); more shapes than `max_shapes_per_document` 400 `too-many-shapes`; an image the image pipeline of the online images (with its SVG sanitizer) refuses or changes 400 `bad-image`; images beyond the caller's quota 400 `quota-exceeded`; a disk below its minimum free space 507 `disk-full`. An accepted file SHALL become, in one step, a new board whose only owner is the caller, holding the file's document unchanged, titled with the file's title, its images stored and counted against the caller; a refused file SHALL store nothing. The page SHALL then list the new board under "My boards".

#### Scenario: The server imports a file as a board of the caller
- **GIVEN** a signed-in owner A and a `.ttufx` titled "Plan" holding two pages, a locked Post-it and an image
- **WHEN** A sends the file to the import route with its session, token and the server's origin
- **THEN** the answer is 200 with a new name of 22 characters, the database holds that board titled "Plan" with A alone in its owner list and the image linked to it, A's usage grew by the size of the image, and A joining it receives the two pages, the locked Post-it and the image

#### Scenario: The import route needs the session, its token and the server's origin
- **GIVEN** a signed-in owner A, and the guest token of a link of a board of A
- **WHEN** a valid `.ttufx` is sent to the import route without a session, with only the guest token, with A's session and without its token, and with A's session, its token and the header `Origin: http://evil.example`
- **THEN** the four answers are 403 `forbidden` and no board is stored

#### Scenario: The server refuses a file the codec refuses
- **GIVEN** a signed-in owner A
- **WHEN** A sends to the import route a file that is not an archive, then a `.ttufx` whose image names an undeclared asset, then a `.ttufx` of a newer format version
- **THEN** the answers are 400 `invalid-file`, 400 `invalid-file` and 400 `too-new`, and A owns no new board

#### Scenario: The server refuses a file beyond its limits
- **GIVEN** a server configured with `max_import_bytes = 20000` and `max_shapes_per_document = 3`, and a signed-in owner A with a quota of 1 000 bytes
- **WHEN** A sends a file of 30 000 bytes, then a `.ttufx` of four Post-its, then a `.ttufx` holding an image of 2 000 bytes
- **THEN** the answers are 413 `too-large`, 400 `too-many-shapes` and 400 `quota-exceeded`, A owns no new board and A's usage is unchanged

#### Scenario: The server refuses an image the pipeline would change
- **GIVEN** a signed-in owner A and a `.ttufx` whose PNG asset carries a `tEXt` chunk (declared with the id of those bytes)
- **WHEN** A sends it to the import route
- **THEN** the answer is 400 `bad-image` and no board and no image are stored

#### Scenario: The server refuses an archive that unpacks beyond its limits
- **GIVEN** a server configured with `max_import_entries = 50` and `max_import_unpacked_bytes = 1000000`, and a signed-in owner A
- **WHEN** A sends an archive of 60 entries, then a `.ttufx` whose `document.json` unpacks to 2 000 000 bytes, then a `.ttufx` whose asset declares 100 bytes but unpacks to 2 000 000 bytes
- **THEN** the three answers are 400 `too-large-unpacked`, A owns no new board and A's usage is unchanged

#### Scenario: Import a board lists the imported board
- **GIVEN** a signed-in owner A on the documents page and a `.ttufx` titled "Plan" holding a Post-it
- **WHEN** A presses Import a board and chooses the file
- **THEN** "My boards" holds "Plan", which opens with the Post-it, joined as owner

#### Scenario: A refused file is explained and not sent
- **GIVEN** a signed-in owner A on the documents page
- **WHEN** A presses Import a board and chooses a file `notes.ttufx` that is not an archive
- **THEN** the page shows "notes.ttufx could not be imported: it is not a valid TimeToUnfix file.", no request reaches the import route, and "My boards" is unchanged

### Requirement: An owner downloads a board as a .ttufx file from the documents page

Each board under "My boards" and "Shared with me" SHALL have a Download button that saves the board's current document, with every image it shows, as a `.ttufx` file named after its title (`untitled.ttufx` without a title), built in the browser by the codec. The server SHALL give the document of a board only to an owner of its list, with its session, its `X-CSRF-Token` and, when one is sent, the server's `Origin` (else 403 `forbidden`), and SHALL answer 400 `in-trash` for a board in the trash; the document of an open board is the one its participants hold.

#### Scenario: The server gives the document of a board to its owners
- **GIVEN** owners A and B, a board "a" of A titled "Plan" with B as co-owner, and B joined to "a" and placing a Post-it
- **WHEN** A asks the document of "a" through the server
- **THEN** the answer is 200 with the title "Plan" and a document holding the Post-it

#### Scenario: The document of a board is refused outside its owners
- **GIVEN** owners A and C signed in, a board "a" of A with a guest link and a reader link, and a board "t" of A in the trash
- **WHEN** the document of "a" is asked without a session, with the guest token, with the reader token, with A's session and without its token, and by C with its session and token; then A asks the document of "t"
- **THEN** the first five answers are 403 `forbidden` and the last is 400 `in-trash`

#### Scenario: Download saves the board as a file
- **GIVEN** a signed-in owner A with a board titled "Plan" holding a locked Post-it and an image
- **WHEN** A presses Download on "Plan" on the documents page
- **THEN** the browser receives `Plan.ttufx`, whose `document.json` holds the locked Post-it and whose archive holds the image

### Requirement: A board survives a round trip through the server

A `.ttufx` file saved by the application, imported, then exported by its owner, from the board or from the documents page, SHALL hold a `document.json` and assets byte for byte equal to the imported file's; only the manifest may differ. The exported file SHALL open in the application with its locks.

#### Scenario: The server keeps the document of an imported file unchanged
- **GIVEN** a signed-in owner A and a `.ttufx` encoded by the codec from a document of two pages holding a locked Post-it, an image and the shadows setting off
- **WHEN** A imports it, asks the document of the new board, and the codec encodes that document with the same image
- **THEN** the `document.json` and the image entries of both archives are byte for byte equal

#### Scenario: The codec encodes a given document like a saved session
- **GIVEN** a document of two pages holding a locked Post-it and an image, its title "Plan" and the image's bytes
- **WHEN** the codec encodes them without an editor session, and a session holding the same document is saved
- **THEN** both archives hold byte for byte equal `document.json` and image entries, and the first manifest's title is "Plan"

#### Scenario: Import then export gives the same document and assets
- **GIVEN** a local page whose document of two pages holds a locked Post-it and an image, saved as `plan.ttufx`
- **WHEN** a signed-in owner imports `plan.ttufx` on the documents page, opens the new board, presses Save, and then presses Download on that board on the documents page
- **THEN** both downloaded files hold a `document.json` and an image entry byte for byte equal to those of `plan.ttufx`, and the file opened on a local page shows the Post-it locked
