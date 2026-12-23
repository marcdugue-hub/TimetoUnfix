# document-versions Specification

## Purpose

Daily versions of an online document, kept a few days within the server's disk budget, that an owner lists and restores as a safety net against a bad workshop moment (decision of the owner, issue #242).

## Requirements

### Requirement: A changed document gets one version per rhythm

When the server writes an online document whose newest version, of any kind, was taken more than `version_interval_seconds` of its configuration ago (default 86 400), or which has none, it SHALL first store the state it replaces as a daily version, dated with the time that state was written. The rhythm and the retention SHALL count from the moment a version was taken, not from its date. A document that is not written gets no version. A version SHALL hold the document only, compressed with zstd; images SHALL NOT be copied.

#### Scenario: A change after the rhythm keeps the state before it as a version
- **GIVEN** a server with `version_interval_seconds = 1` and `snapshot_seconds = 1`, and an owner on "a" who placed a Post-it "A" that was written
- **WHEN** the owner places a Post-it "B" 2 seconds later, then a Post-it "C" 2 seconds after that, and 2 more seconds pass
- **THEN** the database holds two daily versions of "a": the older holds "A" only, the newer "A" and "B", and neither holds "C"

#### Scenario: Changes within the rhythm give one version
- **GIVEN** a server with `version_interval_seconds = 3600` and `snapshot_seconds = 1`, and an owner on "a" who placed a Post-it that was written
- **WHEN** the owner places three more Post-its, each written before the next
- **THEN** the database holds exactly one version of "a"

#### Scenario: A document that does not change gets no version
- **GIVEN** a server with `version_interval_seconds = 1`, and a stored document "a" holding a Post-it
- **WHEN** an owner joins "a", sends no patch, and leaves, and the room is unloaded
- **THEN** the database holds no version of "a"

#### Scenario: A version of an old state counts from when it was taken
- **GIVEN** a server with `version_interval_seconds = 2`, `version_retention_seconds = 3`, `media_gc_seconds = 1` and `snapshot_seconds = 1`, and an owner on "a" who placed a Post-it "A" that was written
- **WHEN** 4 seconds pass, the owner places a Post-it "B", written, then at once a Post-it "C", written, and 1 more second passes
- **THEN** the database holds exactly one version of "a", holding "A" only, dated at least 4 seconds before it was taken

#### Scenario: A version is a compressed document without images
- **GIVEN** a server with `version_interval_seconds = 1` and `snapshot_seconds = 1`, and an owner on "a" who uploaded a PNG and placed an image of it, written
- **WHEN** 2 seconds pass and the owner places a Post-it, written
- **THEN** the stored content of the version is a zstd frame whose decompressed text is the JSON of a document naming the image, and the database still holds one image of that id

### Requirement: Versions are kept for the retention delay and within a count

The server SHALL remove a version older than `version_retention_seconds` of its configuration (default 604 800), of any kind, at its collection pass of unused images, and SHALL keep at most `max_versions_per_document` versions of a document (default 20): when a new one is stored beyond the count, it SHALL remove the oldest `before-restore` versions first, and, only when no `before-restore` version is left to remove, the oldest of the daily and `manual` versions together, by the time they were taken. A board deleted for good, by its owner or purged from the trash, SHALL lose its versions; a duplicated or imported board SHALL start without versions.

#### Scenario: A version older than the retention is removed
- **GIVEN** a server with `version_retention_seconds = 1` and `media_gc_seconds = 1`, and a board "a" holding one version
- **WHEN** 3 seconds pass
- **THEN** the database holds no version of "a"

#### Scenario: A version made by hand older than the retention is removed
- **GIVEN** a server with `version_retention_seconds = 1` and `media_gc_seconds = 1`, and an owner A who created a version of a board "a" by hand
- **WHEN** 3 seconds pass
- **THEN** the database holds no version of "a"

#### Scenario: A document keeps at most the configured number of versions
- **GIVEN** a server with `max_versions_per_document = 2`, and a board "a" holding one daily version
- **WHEN** its owner restores a version three times, each time the newest one
- **THEN** the database holds two versions of "a": its daily version and the newest `before-restore` version

#### Scenario: Versions made by hand follow the cap
- **GIVEN** a server with `max_versions_per_document = 2`, and a board "a" holding one daily version
- **WHEN** its owner restores the daily version, then creates a version by hand, then another
- **THEN** the database holds two versions of "a", both `manual`: the `before-restore` version was removed first, then the daily one, the oldest left

#### Scenario: A board deleted for good loses its versions
- **GIVEN** an owner A with a board "a" holding one version, in the trash
- **WHEN** A deletes "a" forever
- **THEN** the database holds no version of "a"

#### Scenario: A duplicated board starts without versions
- **GIVEN** an owner A with a board "a" holding one version
- **WHEN** A duplicates "a"
- **THEN** the copy has no version and "a" still has one

### Requirement: An owner lists the versions of a board

The server SHALL answer `GET /board/<name>/versions` with the versions of the board, newest first, each with its id, its time and its kind (`daily`, `before-restore` or `manual`), only to an owner of the board's list with its session, its `X-CSRF-Token` and, when one is sent, the server's `Origin`; any other request SHALL be answered 403 `forbidden`, a board in the trash 400 `in-trash`. Guests and readers SHALL never receive a version.

#### Scenario: An owner receives the versions of its board
- **GIVEN** owners A and B, a board "a" of A with B as co-owner, holding a daily version and a version made by a restore
- **WHEN** B asks the versions of "a" with its session and token
- **THEN** the answer is 200 with two versions, the `before-restore` one first, each with an id and a time

#### Scenario: The versions are refused outside the owners
- **GIVEN** owners A and C signed in, a board "a" of A with a guest link and a reader link and one version, and a board "t" of A in the trash
- **WHEN** the versions of "a" are asked without a session, with the guest token, with the reader token, with A's session and without its token, and by C with its session and token; then A asks the versions of "t"
- **THEN** the first five answers are 403 `forbidden` and the last is 400 `in-trash`

### Requirement: The version routes are rate-limited per owner

The server SHALL count the requests of an owner account to the version routes, listing, creating and restoring together, and SHALL answer 429 `rate-limited` to a request beyond `max_version_requests_per_minute` of its configuration (default 30) within one minute, changing nothing.

#### Scenario: Version requests beyond the rate are refused
- **GIVEN** a server with `max_version_requests_per_minute = 3`, and an owner A with a board "a"
- **WHEN** A asks the versions of "a" four times at once
- **THEN** the first three answers are 200 and the fourth is 429 `rate-limited`

#### Scenario: A restore beyond the rate is refused
- **GIVEN** a server with `max_version_requests_per_minute = 3`, and an owner A with a board "a" holding one version
- **WHEN** A asks the versions of "a" three times, then restores the version
- **THEN** the restore is answered 429 `rate-limited` and the document and the versions of "a" are unchanged

#### Scenario: Creating a version beyond the rate is refused
- **GIVEN** a server with `max_version_requests_per_minute = 3`, and an owner A with a board "a"
- **WHEN** A asks the versions of "a" three times, then creates a version of "a"
- **THEN** the creation is answered 429 `rate-limited` and the database holds no version of "a"

### Requirement: An owner restores a version

The server SHALL answer `POST /board/<name>/versions/<id>/restore` only to an owner of the board with its session, its `X-CSRF-Token` and the server's `Origin` (else 403 `forbidden`; 400 `in-trash`; 404 `no-version` for a version the board does not hold). It SHALL store the current state as a `before-restore` version, then make the version's document current, keeping the title: sent to every participant as one patch, numbered like any other.

#### Scenario: A restore reaches every participant as one patch
- **GIVEN** an owner A and a guest G on "a", a daily version of "a" holding one Post-it "A", and the current document holding "A" and a Post-it "B" on a second page
- **WHEN** A restores the version through the server
- **THEN** A and G each receive exactly one patch, after which the document holds "A" on one page and no "B", the title of "a" is unchanged, and the versions of "a" hold a new `before-restore` version whose document holds "B"

#### Scenario: The restore patch turns the current document into the version
- **GIVEN** a current document and the document of a version that share, add and remove pages, shapes, groups, a locked shape, slides, document colours and settings, and differ in their properties
- **WHEN** the restore patch from the current document to the version's is applied to the current document
- **THEN** the result equals the version's document with the properties of the current one, and the patch has no author

#### Scenario: A board nobody has open is restored in storage
- **GIVEN** an owner A, a stored board "a" holding a daily version with one Post-it and a current document with two
- **WHEN** A restores the version, then joins "a"
- **THEN** the answer is 200 and the welcome holds one Post-it

#### Scenario: A restore outside the owners is refused
- **GIVEN** owners A and C signed in, a board "a" of A with a guest link, a reader link and one version
- **WHEN** the version is restored without a session, with the guest token, with the reader token, with A's session and without its token, with A's session, its token and the header `Origin: http://evil.example`, and by C with its session, token and origin
- **THEN** the six answers are 403 `forbidden` and the document and the versions of "a" are unchanged

#### Scenario: A version of another board is not found
- **GIVEN** an owner A with boards "a" and "b", "b" holding a version
- **WHEN** A restores on "a" the id of the version of "b", then an id no board holds
- **THEN** both answers are 404 `no-version` and "a" is unchanged

#### Scenario: A restore below the minimum free disk is refused
- **GIVEN** a server whose minimum free disk is larger than the free space of its data directory, and an owner A with a board "a" holding one version
- **WHEN** A restores the version
- **THEN** the answer is 507 `disk-low`, the document and the versions of "a" are unchanged

#### Scenario: A version beyond the shape limit is refused
- **GIVEN** a board "a" holding a version of three Post-its, and the server restarted with `max_shapes_per_document = 2`
- **WHEN** its owner restores the version
- **THEN** the answer is 400 `too-many-shapes` and "a" is unchanged

### Requirement: The documents page shows the versions of a board

Each board under "My boards" and "Shared with me" SHALL have a Versions item in its More menu (spec `documents-page`, "Each board row groups its secondary actions in a More menu") that opens a dialog listing the board's versions, newest first, each with its date and time in the language of the browser, a version made by a restore marked "Before restore", and "No version yet." when there is none. Each version SHALL have a Restore button that asks for confirmation, restores it, says "Version restored." and lists the versions again.

#### Scenario: The dialog lists the versions of a board
- **GIVEN** a signed-in owner A on the documents page, and a board "Plan" of A holding one daily version
- **WHEN** A presses Versions on "Plan"
- **THEN** a dialog lists one version showing a date and a time, with a Restore button

#### Scenario: A board without versions says so
- **GIVEN** a signed-in owner A on the documents page, and a new board "Plan" of A
- **WHEN** A presses Versions on "Plan"
- **THEN** the dialog reads "No version yet."

#### Scenario: Restore from the dialog changes the board for everyone
- **GIVEN** a signed-in owner A on the documents page, a guest G on the board "Plan" of A, "Plan" holding a daily version with one Post-it and a current document with two
- **WHEN** A presses Versions on "Plan", then Restore on the version, and confirms
- **THEN** G's board shows one Post-it, and A's dialog reads "Version restored." and lists a version marked "Before restore" first

#### Scenario: A board joined by a link offers no versions
- **GIVEN** a guest G and a reader R on the board "Plan" through its links
- **WHEN** they look at their board pages
- **THEN** neither page holds a Versions control

### Requirement: A restore is not an undo step

A restore SHALL NOT be an undo step of any board: it is made by the server from the documents page, and the patch it sends has no author, so it is a remote change outside the history of every participant, its owner included (design D10 gives the reasons). Restoring the `before-restore` version SHALL be the way back: it gives back the state before the restore, and stores in turn the restored state as a new `before-restore` version.

#### Scenario: The before-restore version gives back the state before the restore
- **GIVEN** an owner A on "a", a daily version of "a" holding one Post-it "A", and the current document holding "A" and "B"
- **WHEN** A restores the daily version, then restores the `before-restore` version it made
- **THEN** the document holds "A" and "B" again, and the versions of "a" hold two `before-restore` versions, the newer holding "A" only

#### Scenario: Undo after a restore leaves the restored state
- **GIVEN** a signed-in owner A, a board "Plan" holding a daily version with one Post-it "A", open by A in one tab whose history holds only A's gesture of placing a Post-it "C", and the documents page in another tab
- **WHEN** A restores that version from the documents page, then presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the board shows "A" only after the restore, after the undo and after the redo, and "C" does not come back

### Requirement: An owner creates a version by hand

The server SHALL answer `POST /board/<name>/versions` only to an owner of the board's list with its session, its `X-CSRF-Token` and the server's `Origin` (else 403 `forbidden`; 400 `in-trash`; 507 `disk-low` below the minimum free disk). It SHALL store the board's current state, changes not yet written included, as a version of kind `manual`, answer 201 with its id, time and kind, and change neither the document nor its patch numbers.

#### Scenario: An owner keeps the current state as a version
- **GIVEN** an owner A, and a stored board "a" holding a Post-it "A" that nobody has open
- **WHEN** A creates a version of "a" with its session, token and origin
- **THEN** the answer is 201 with an id, a time and the kind `manual`, the database holds one `manual` version of "a" holding "A", the list of the versions of "a" gives it first with the kind `manual`, and the document of "a" is unchanged

#### Scenario: A co-owner keeps the unwritten state of an open board
- **GIVEN** a server with `snapshot_seconds = 3600`, owners A and B, a board "a" of A with B as co-owner, and A on "a" who placed a Post-it "A" not yet written
- **WHEN** B creates a version of "a"
- **THEN** the answer is 201, the `manual` version of "a" holds "A", and A receives no patch

#### Scenario: Creating a version outside the owners is refused
- **GIVEN** owners A and C signed in, a board "a" of A with a guest link and a reader link, and a board "t" of A in the trash
- **WHEN** a version of "a" is created without a session, with the guest token, with the reader token, with A's session and without its token, with A's session and its token but no `Origin` header, with A's session, its token and the header `Origin: http://evil.example`, and by C with its session, token and origin; then A creates a version of "t"
- **THEN** the first seven answers are 403 `forbidden`, the last is 400 `in-trash`, and the database holds no version of "a" nor of "t"

#### Scenario: Creating a version below the minimum free disk is refused
- **GIVEN** a server whose minimum free disk is larger than the free space of its data directory, and an owner A with a board "a"
- **WHEN** A creates a version of "a"
- **THEN** the answer is 507 `disk-low` and the database holds no version of "a"

#### Scenario: A version made by hand counts in the rhythm
- **GIVEN** a server with `version_interval_seconds = 3600` and `snapshot_seconds = 1`, and an owner A on "a" who placed a Post-it "A" that was written
- **WHEN** A creates a version of "a", then places a Post-it "B", written
- **THEN** no version of "a" was taken after the `manual` one: the newest version of "a" is the `manual` one, holding "A" and not "B"

#### Scenario: A version made by hand keeps the images it names
- **GIVEN** a server with `media_gc_seconds = 1` and `media_grace_seconds = 1`, and an owner A on "a" who uploaded a PNG and placed an image of it, written
- **WHEN** A creates a version of "a", then deletes the image from the board, written, and 3 seconds pass
- **THEN** the PNG is still answered 200

#### Scenario: A version made by hand is restored like the others
- **GIVEN** an owner A on "a" holding a Post-it "A", and a `manual` version of "a" holding "A"
- **WHEN** A places a Post-it "B", then restores the `manual` version
- **THEN** the document holds "A" only, and the versions of "a" hold the `manual` version and a `before-restore` version holding "A" and "B"

### Requirement: The documents page creates a version by hand

The Versions dialog of a board SHALL have a "Create a version" button that creates a version of the board's current state at once, without confirmation, says "Version created." and lists the versions again; a version made by hand SHALL be marked "Created by hand" in the list and have a Restore button like the others. A refusal SHALL be named in the dialog. Guests and readers have no Versions control, so no way to create one.

#### Scenario: Create a version from the dialog lists it marked by hand
- **GIVEN** a signed-in owner A on the documents page, and a board "Plan" of A holding one Post-it
- **WHEN** A presses Versions on "Plan", then "Create a version"
- **THEN** the dialog reads "Version created." and lists first a version marked "Created by hand", showing a date and a time, with a Restore button

#### Scenario: A version made by hand is restored from the dialog
- **GIVEN** a signed-in owner A on the documents page, a board "Plan" of A open in another tab of A with one Post-it, and a version of "Plan" created by hand from the dialog
- **WHEN** A places a second Post-it on the board, then presses Restore on the version marked "Created by hand" and confirms
- **THEN** A's board shows one Post-it, and the dialog reads "Version restored."

#### Scenario: Creating too many versions is refused in the dialog
- **GIVEN** a server with `max_version_requests_per_minute = 1`, and a signed-in owner A on the documents page with a board "Plan"
- **WHEN** A presses Versions on "Plan" (the list, the one request of the minute), then "Create a version"
- **THEN** the dialog reads "Too many requests. Try again in a minute." and no version of "Plan" is created

### Requirement: Creating a version is not an undo step

Creating a version SHALL NOT be a gesture of any board: it sends no patch and records no undo step in any history, so Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z on a board keep acting on the gestures made before it, and the version stays listed.

#### Scenario: Undo after creating a version takes back the gesture before it
- **GIVEN** a signed-in owner A, a board "Plan" open by A in one tab whose history holds only A's gesture of placing a Post-it "C", and the documents page in another tab
- **WHEN** A creates a version of "Plan" from the documents page, then presses Cmd/Ctrl+Z on the board, then Cmd/Ctrl+Shift+Z
- **THEN** the board shows no "C" after the undo and "C" again after the redo, and the Versions dialog still lists one version marked "Created by hand"
