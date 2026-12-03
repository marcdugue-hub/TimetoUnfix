# sync-server Specification

## Purpose

The server of the online mode (decisions 0101, 0107): one room per open document, patches numbered, validated against the shape table, the rights and the limits, then rebroadcast; documents stored in SQLite in batches; every limit in its configuration file; JSON logs and `/healthz`; the web page served beside the boards.

## Requirements

### Requirement: One room holds each open document

The server SHALL hold one room per document that has at least one participant: the first participant who joins a document SHALL load it from storage (an unknown document starts empty, with one default page), and every later participant SHALL join the same room. When the last participant leaves, the server SHALL keep the room for the idle unload delay of its configuration; a participant who joins within that delay SHALL find the room as it was, and after it the server SHALL write the document and unload the room from memory.

#### Scenario: A stored document is loaded at the first join
- **GIVEN** a stored document "a" holding a Post-it, and no participant on it
- **WHEN** a participant joins "a"
- **THEN** its welcome holds the Post-it and the sequence number the document was stored with

#### Scenario: A participant who comes back within the delay finds the room
- **GIVEN** a server with an idle unload delay of 2 seconds, and the only participant of "a" who created a Post-it and left
- **WHEN** a participant joins "a" one second later
- **THEN** its welcome holds the Post-it, and the logs hold no unload of "a"

#### Scenario: An idle room is written and unloaded after the delay
- **GIVEN** a server with an idle unload delay of 1 second, and the only participant of "a" who created a Post-it
- **WHEN** the participant leaves and 2 seconds pass
- **THEN** the logs hold one unload of "a", and the stored document "a" holds the Post-it

### Requirement: Documents are stored in batches

The server SHALL write the document of a room to its database at most once per snapshot interval of its configuration while patches arrive, when the room is unloaded, and when the server is asked to stop (signal TERM or INT), never once per patch. A written document SHALL hold its content, compressed, its last sequence number and the author seeds given on it. A server started again on the same data directory SHALL give back every document as it was last written.

#### Scenario: Many patches give one write
- **GIVEN** a server with a snapshot interval of 1 second, and one participant on "a"
- **WHEN** the participant sends 10 patches within half a second
- **THEN** the logs hold exactly one snapshot of "a" in the following second, with the sequence number 10

#### Scenario: A stopped server gives the document back after a restart
- **GIVEN** a participant who created two Post-its on "a"
- **WHEN** the server is stopped with the signal TERM and started again on the same data directory, and a participant joins "a"
- **THEN** its welcome holds the two Post-its and the sequence number 2

#### Scenario: The stored content is compressed
- **GIVEN** a document written by the server
- **WHEN** its stored content is read from the database
- **THEN** it is a zstd frame whose decompressed text is the JSON of the document

### Requirement: Author seeds stay unique across restarts

The server SHALL never give, on one document, an author seed it gave before on that document, including before a restart: the seeds given are stored with the document and a new seed is drawn outside them.

#### Scenario: A seed given before a restart is kept with the document
- **GIVEN** a participant who joined "a" and created a Post-it
- **WHEN** the server is stopped and started again, and a second participant joins "a"
- **THEN** the stored seeds of "a" hold the first seed, and the second welcome holds a seed different from it

### Requirement: The server validates every patch

The server SHALL refuse, whole, a patch message that does not parse, a patch of another version than 1, a patch that puts a shape whose kind is not in the shape table, and a patch after which the document would hold more shapes than the limit of the configuration. A refused patch SHALL NOT be numbered, applied, stored nor sent to anyone; its sender SHALL receive an `error` message naming the reason, then the board as the server holds it (see "A refused patch gives its sender the board back" in `live-sync`).

#### Scenario: A patch of another version is refused
- **GIVEN** two participants on "a"
- **WHEN** the first sends a patch of version 2 that puts a Post-it
- **THEN** the first receives the error `bad-version` then the board, the second receives nothing, and the next accepted patch is numbered 1

#### Scenario: A shape of an unknown kind is refused
- **GIVEN** two participants on "a"
- **WHEN** the first sends a patch that puts a shape of the kind "unknown-kind"
- **THEN** the first receives the error `bad-shape` then the board, and the second receives nothing

#### Scenario: A patch beyond the shape limit is refused
- **GIVEN** a server configured with 2 shapes per document, and a document "a" holding 2 shapes
- **WHEN** a participant sends a patch that puts a third shape
- **THEN** it receives the error `too-many-shapes` then the board, and the document still holds 2 shapes

#### Scenario: A message that is not a patch is refused
- **GIVEN** one participant on "a"
- **WHEN** it sends the text `{"t":"ops","ops":[]}`
- **THEN** it receives the error `bad-message` then the board, and it stays connected

### Requirement: The server enforces the roles of the participants

The server SHALL give every participant one role on the document it joins: owner, guest or reader, and to a guest the list of the pages shared with it. An owner's patch SHALL be accepted whatever it changes. A reader's patch SHALL be refused. A guest's patch SHALL be refused whole when one of its operations touches a page not shared with the guest, creates, deletes, renames, moves or changes the background of a page, or changes a document setting, the document colours or the document properties; a guest's changes of shapes and groups on a shared page SHALL be accepted. A refused patch gets the error `forbidden` and the board back, as in "The server validates every patch".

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

### Requirement: Locked elements and locks are the owner's

The server SHALL refuse a guest's patch that puts, deletes or reorders a shape the document holds locked (spec `shape-lock`), or that changes the lock of a shape (locks or unlocks it, or puts a new shape locked). An owner's change of a locked shape or of a lock SHALL be accepted.

#### Scenario: A guest's move of a locked shape is refused
- **GIVEN** an owner and a guest on "a", a locked Post-it on a page shared with the guest
- **WHEN** the guest sends a patch that puts the Post-it at another position
- **THEN** the guest receives the error `forbidden` then the board, and the Post-it stays where it was

#### Scenario: A guest's delete of a locked shape is refused
- **GIVEN** an owner and a guest on "a", a locked Post-it on a page shared with the guest
- **WHEN** the guest sends a patch that deletes the Post-it
- **THEN** the guest receives the error `forbidden` then the board, and the document still holds the Post-it

#### Scenario: A guest's lock is refused
- **GIVEN** an owner and a guest on "a", an unlocked Post-it on a page shared with the guest
- **WHEN** the guest sends a patch that puts the Post-it locked
- **THEN** the guest receives the error `forbidden` then the board, and the Post-it stays unlocked

#### Scenario: An owner unlocks a locked shape
- **GIVEN** an owner and a guest on "a", a locked Post-it
- **WHEN** the owner sends a patch that puts the Post-it unlocked
- **THEN** the patch is numbered, both receive it, and the Post-it is unlocked

### Requirement: Every limit comes from the configuration file

The server SHALL read, at start, one configuration file (TOML) holding its listening address, its data directory, the folder of the web page, and every limit: participants per board (default 20), rooms held, largest message, messages queued per participant, messages per second per connection, idle unload delay, snapshot interval, shapes per document, minimum free disk (default 10 GB), the ratio of a limit at which a warning is logged, the owner whitelist and the quotas of owners. A field left out SHALL take its default; an unknown field or a value of the wrong type SHALL stop the server at start with a message naming it. A message beyond the rate of its connection SHALL be refused with the error `rate-limited`, like a refused patch.

#### Scenario: A missing field takes its default
- **WHEN** the server starts with a configuration file that only sets the listening address and the data directory
- **THEN** a fourth participant can join a board after three, and the twenty-first participant of a board is refused with `board-full`

#### Scenario: An unknown field stops the server
- **WHEN** the server starts with a configuration file holding the field `max_participant` (misspelt)
- **THEN** the server exits with a non-zero status and a message naming `max_participant`

#### Scenario: Messages beyond the rate are refused
- **GIVEN** a server configured with 5 messages per second, and one participant on "a"
- **WHEN** the participant sends 10 patches at once
- **THEN** the first 5 are numbered, the others are answered with the error `rate-limited`, and the participant stays connected

### Requirement: The server logs JSON lines and answers a health check

The server SHALL write its log to the standard output, one JSON object per line with at least the members `time`, `level` and `event`, and SHALL log a warning when a limit is approached: participants of a board, rooms held, or free disk of the data directory below the minimum of the configuration (checked at start and at each snapshot). The route `/healthz` SHALL answer the status 200 with `ok` while the database can be read, and 503 otherwise.

#### Scenario: Each log line is a JSON object
- **WHEN** the server starts, a participant joins "a" and leaves
- **THEN** every line of the standard output parses as a JSON object with `time`, `level` and `event`, and the lines hold the events `start`, `join` and `leave`

#### Scenario: A board near its participant limit is logged
- **GIVEN** a server configured with 5 participants per board and a warning ratio of 0.8
- **WHEN** a fourth participant joins "a"
- **THEN** the logs hold a line of level `warn` and event `participants-high` naming "a"

#### Scenario: Low free disk is logged at start
- **WHEN** the server starts with a minimum free disk larger than the free space of its data directory
- **THEN** the logs hold a line of level `warn` and event `disk-low`

#### Scenario: The health check answers ok
- **WHEN** a client requests `/healthz` on a running server
- **THEN** it receives the status 200 and the body `ok`

### Requirement: The server serves the web page

The server SHALL serve the files of the web page folder of its configuration on the same address as the boards: the root path gives `index.html`, and the WebSocket route of the boards stays available beside it. Without a web page folder, the server serves the boards only.

#### Scenario: The root gives the page
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/`
- **THEN** it receives the status 200 and the content of that `index.html`

### Requirement: The server writes only in its data directory

The server SHALL write files only in the data directory of its configuration (the database) and in the temporary directory of the system, so that it runs on a read-only root file system with one writable volume.

#### Scenario: The server runs from a read-only working directory
- **GIVEN** a working directory the server cannot write, and an empty writable data directory
- **WHEN** the server starts there and a participant creates a Post-it on "a" and the server is stopped
- **THEN** the server ran without error, the data directory holds the database, and the working directory is unchanged

### Requirement: The server sends a content security policy with the web page

The server SHALL send, with every file of the web page folder it serves (`index.html` given for the root and for any other path included), a `Content-Security-Policy` header that allows scripts from its own address and WebAssembly but no inline script (`script-src 'self' 'wasm-unsafe-eval'`), and connections to its own address and to secure WebSockets only (`connect-src 'self' wss:`). The WebSocket route of the boards and the health routes SHALL NOT carry it.

#### Scenario: The page carries the policy
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/`
- **THEN** the response carries a `Content-Security-Policy` header whose `script-src` is `'self' 'wasm-unsafe-eval'` and whose `connect-src` is `'self' wss:`

#### Scenario: The health check carries no policy
- **WHEN** a client requests `/healthz` on a server whose web page folder holds an `index.html`
- **THEN** it receives the status 200 and no `Content-Security-Policy` header
