## ADDED Requirements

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

## MODIFIED Requirements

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
