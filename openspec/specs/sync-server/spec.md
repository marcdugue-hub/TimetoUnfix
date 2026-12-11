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

The server SHALL read, at start, one configuration file (TOML) holding its listening address, its data directory, the folder of the web page, and every limit: participants per board (default 20), rooms held, largest message, messages queued per participant, messages per second per connection, idle unload delay, snapshot interval, shapes per document, minimum free disk (default 10 GB), the ratio of a limit at which a warning is logged, the storage quota of the server's admin account (default 5 GB) and of every other owner account (default 1 GB), the collection interval of unused images (default one hour) and their grace delay (default one day), the rhythm of the document versions (default one day), their retention (default seven days), the versions kept per document (default 20) and the requests to the version routes per minute of an owner account (default 30) (spec `document-versions`). It SHALL hold one optional statement of the operator for the privacy page (spec `privacy`): how long the host keeps the server's log lines, in days (`log_retention_days`, left out by default). It SHALL also hold the sign-in of the owners (spec `owner-auth`): the public address of the server, the OpenID Connect providers (Google, Microsoft: issuer, client id, client secret), the session lifetime (default 30 days), how recent the sign-in at the provider must be to delete an account (`reauth_seconds`, default 300 seconds), the sign-ins in progress held at once (default 1000), `trust_address_roles` (default false, for local development and tests only), and the whitelist, a list of entries each with an e-mail address, an optional quota and an optional `admin` flag; an entry without a quota takes the admin quota when it is the admin entry and the owner quota otherwise. A field left out SHALL take its default; an unknown field, a value of the wrong type, a whitelist entry without an `@` in its address, two entries of the same address, two admin entries, a provider without a public address, a provider issuer that is not `https` (but on a loopback host), a `reauth_seconds` or a `log_retention_days` of 0, or `trust_address_roles = true` with a listening address that is not a loopback address SHALL stop the server at start with a message naming it. There SHALL be no limit on the number of documents of an owner: the storage quota is the only per-owner limit, and the field `max_documents_per_owner` is unknown. A message beyond the rate of its connection SHALL be refused with the error `rate-limited`, like a refused patch. The size limit of an image is the one of the desktop (spec `image-import`), shared and not configured.

#### Scenario: A missing field takes its default
- **WHEN** the server starts with a configuration file that only sets the listening address, the data directory and `trust_address_roles = true`
- **THEN** a fourth participant can join a board after three, and the twenty-first participant of a board is refused with `board-full`

#### Scenario: An unknown field stops the server
- **WHEN** the server starts with a configuration file holding the field `max_participant` (misspelt)
- **THEN** the server exits with a non-zero status and a message naming `max_participant`

#### Scenario: Messages beyond the rate are refused
- **GIVEN** a server configured with 5 messages per second, and one participant on "a"
- **WHEN** the participant sends 10 patches at once
- **THEN** the first 5 are numbered, the others are answered with the error `rate-limited`, and the participant stays connected

#### Scenario: The image limits take their defaults
- **WHEN** the server reads a configuration file that sets none of the image limits
- **THEN** the admin quota is 5 000 000 000 bytes, the quota of another owner 1 000 000 000 bytes, the collection interval 3600 seconds and the grace delay 86 400 seconds

#### Scenario: The version fields take their defaults
- **WHEN** the server reads a configuration file that sets none of the version fields
- **THEN** `version_interval_seconds` is 86 400, `version_retention_seconds` 604 800, `max_versions_per_document` 20 and `max_version_requests_per_minute` 30

#### Scenario: The version fields are read
- **WHEN** the server reads a configuration file holding `version_interval_seconds = 60`, `version_retention_seconds = 120`, `max_versions_per_document = 3` and `max_version_requests_per_minute = 5`
- **THEN** it accepts the file and the four fields hold these values

#### Scenario: The sign-in fields take their defaults
- **WHEN** the server reads a configuration file that sets no sign-in field
- **THEN** the session lifetime is 2 592 000 seconds, `reauth_seconds` is 300, `log_retention_days` is left out, the sign-ins in progress are 1000, `trust_address_roles` is false, and the whitelist and the providers are empty

#### Scenario: A whitelist entry takes the quota of its kind
- **WHEN** the server reads a whitelist of an admin entry and an owner entry without quotas, and a third entry with a quota of 2 000 000 000 bytes
- **THEN** their quotas are 5 000 000 000, 1 000 000 000 and 2 000 000 000 bytes

#### Scenario: Two admin entries stop the server
- **WHEN** the server starts with a whitelist holding two entries with `admin = true`
- **THEN** the server exits with a non-zero status and a message naming `admin`

#### Scenario: An issuer without https stops the server
- **WHEN** the server starts with the Google issuer `http://accounts.example.test`
- **THEN** the server exits with a non-zero status and a message naming `issuer`

#### Scenario: A limit of documents per owner stops the server
- **WHEN** the server reads a configuration file holding `max_documents_per_owner = 100`
- **THEN** it refuses the file with a message naming `max_documents_per_owner`

#### Scenario: Trusting addresses on a public address stops the server
- **WHEN** the server reads a configuration file holding `trust_address_roles = true` and `listen = "0.0.0.0:7171"`
- **THEN** it refuses the file with a message naming `trust_address_roles` and saying that it needs a loopback listening address

#### Scenario: Trusting addresses on a loopback address is accepted
- **WHEN** the server reads a configuration file holding `trust_address_roles = true` and `listen = "127.0.0.1:7171"`
- **THEN** it accepts the file and `trust_address_roles` is true

#### Scenario: The re-authentication delay and the log retention are read
- **WHEN** the server reads a configuration file holding `reauth_seconds = 60` and `log_retention_days = 14`
- **THEN** it accepts the file, `reauth_seconds` is 60 and `log_retention_days` is 14

#### Scenario: A re-authentication delay of zero is refused
- **WHEN** the server reads a configuration file holding `reauth_seconds = 0`
- **THEN** it refuses the file with an error naming `reauth_seconds`

#### Scenario: A log retention of zero days is refused
- **WHEN** the server reads a configuration file holding `log_retention_days = 0`
- **THEN** it refuses the file with an error naming `log_retention_days`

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

The server SHALL serve the files of the web page folder of its configuration on the same address as the boards: the root path gives `index.html`, and the WebSocket route of the boards stays available beside it. A path under `/assets/` SHALL give the file of that name in the `assets` folder of the web page folder, and, when there is no such file, the status 404 with an empty body and no `Cache-Control` header, never `index.html`, so that a cache in front of the server never keeps the page under the address of a missing file. Any other path that no route of the server answers SHALL give `index.html` with the status 200, as the page's own routes need. Without a web page folder, the server serves the boards only.

#### Scenario: The root gives the page
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/`
- **THEN** it receives the status 200 and the content of that `index.html`

#### Scenario: A file of the assets folder is served
- **GIVEN** a server whose web page folder holds an `index.html` and a file `assets/app-1234.js`
- **WHEN** a client requests `/assets/app-1234.js`
- **THEN** it receives the status 200, the content of that file and the `Content-Security-Policy` header of the page

#### Scenario: A missing file of the assets folder is not found
- **GIVEN** a server whose web page folder holds an `index.html` and an `assets` folder without `app-old.js`
- **WHEN** a client requests `/assets/app-old.js`
- **THEN** it receives the status 404, a body without the content of `index.html`, and no `Cache-Control` header

#### Scenario: A page route still gives the page
- **GIVEN** a server whose web page folder holds an `index.html`
- **WHEN** a client requests `/privacy`, then `/some/page`
- **THEN** each time it receives the status 200 and the content of that `index.html`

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

### Requirement: Only a joined owner or guest uploads an image

The server SHALL give, in the welcome of an owner or a guest, an upload key drawn at random for that join, and none to a reader. It SHALL accept an upload on `POST /board/<name>/media` only with the header `Authorization: Bearer <key>` of a participant joined to the board `<name>` now, and SHALL refuse any other with the status 403 and the code `forbidden`, storing nothing. A key stops working when its participant leaves.

#### Scenario: An owner uploads a PNG
- **GIVEN** an owner on "a"
- **WHEN** it uploads a PNG with the key of its welcome
- **THEN** it receives the status 201 and the id of the image, the lowercase SHA-256 of the stored bytes

#### Scenario: A guest uploads an image
- **GIVEN** an owner and a guest on "a"
- **WHEN** the guest uploads a PNG with the key of its welcome
- **THEN** it receives the status 201 and the id of the image

#### Scenario: A reader's welcome carries no upload key
- **GIVEN** an owner on "a"
- **WHEN** a reader joins "a"
- **THEN** its welcome holds no upload key

#### Scenario: An upload without a key is refused
- **GIVEN** an owner on "a"
- **WHEN** a client uploads a PNG to "a" without the `Authorization` header, then with an invented key
- **THEN** both answers have the status 403 and the code `forbidden`, and the image is not served

#### Scenario: The key of another board is refused
- **GIVEN** an owner on "a" and an owner on "b"
- **WHEN** the owner of "a" uploads a PNG to "b" with its own key
- **THEN** it receives the status 403 and the code `forbidden`

#### Scenario: The key of a participant who left is refused
- **GIVEN** an owner who joined "a", kept its key, and left
- **WHEN** a client uploads a PNG to "a" with that key
- **THEN** it receives the status 403 and the code `forbidden`

### Requirement: The server checks every uploaded image by its content

The server SHALL take an uploaded body through the pipeline of the desktop (spec `image-import`): the content decides the type, never a name nor the declared `Content-Type`; the same limit of 20 MiB; the metadata of a JPEG and a PNG stripped; an SVG sanitized by the same allow-list. It SHALL store the bytes it prepared, named by their SHA-256, once. A refused body is answered `too-large` (413), `unsupported` (415) or `unsafe` (422), and nothing is stored.

#### Scenario: The text chunks of an uploaded PNG are stripped
- **GIVEN** an owner on "a"
- **WHEN** it uploads a PNG that carries a `tEXt`, an `eXIf` and a `tIME` chunk
- **THEN** the image served under the id it received holds none of these chunks, and its `IHDR`, `IDAT` and `IEND` chunks are those of the file

#### Scenario: A text declared as a PNG is refused
- **GIVEN** an owner on "a"
- **WHEN** it uploads a text file with the header `Content-Type: image/png`
- **THEN** it receives the status 415 and the code `unsupported`

#### Scenario: A GIF is refused
- **GIVEN** an owner on "a"
- **WHEN** it uploads a GIF
- **THEN** it receives the status 415 and the code `unsupported`

#### Scenario: An upload over 20 MiB is refused
- **GIVEN** an owner on "a"
- **WHEN** it uploads a body of 20 MiB plus one byte
- **THEN** it receives the status 413 and the code `too-large`, and nothing is stored

#### Scenario: An uploaded SVG is sanitized by the allow-list
- **GIVEN** an owner on "a"
- **WHEN** it uploads an SVG holding a rectangle, a `script`, a circle with an `onload` attribute, a `foreignObject`, an `image` whose `href` is a web address, an `a` element and a `metadata` element
- **THEN** it receives the status 201, and the image served under its id holds the rectangle and the circle, no `script`, no attribute that starts with `on`, no `foreignObject`, no web address, no `a` and no `metadata`

#### Scenario: An SVG whose style loads an outside resource is refused
- **GIVEN** an owner on "a"
- **WHEN** it uploads an SVG whose `style` element holds `@import url(https://example.com/a.css)`
- **THEN** it receives the status 422 and the code `unsafe`, and nothing is stored

#### Scenario: An SVG that declares an entity is refused
- **GIVEN** an owner on "a"
- **WHEN** it uploads an SVG that declares an entity in a document type
- **THEN** it receives the status 422 and the code `unsafe`

#### Scenario: The same bytes are stored once
- **GIVEN** an owner on "a" and an owner on "b"
- **WHEN** both upload the same PNG
- **THEN** both receive the same id, and the database holds one image of that id

#### Scenario: A prepared image uploaded again keeps its id
- **GIVEN** an owner on "a"
- **WHEN** it uploads a JPEG with an Exif segment, then uploads the bytes served under the id it received
- **THEN** the second upload answers the same id

### Requirement: Images are served with their checked type and a long cache

The server SHALL serve a stored image on `GET /media/<id>`, `<id>` being 64 lowercase hexadecimal digits, with the media type decided at its upload, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff` and the policy `default-src 'none'; style-src 'unsafe-inline'; sandbox`. Any other path, or an id it does not hold, SHALL be answered 404. The two media routes SHALL allow requests from any origin, without credentials.

#### Scenario: A stored JPEG is served as a JPEG with a long cache
- **GIVEN** a JPEG uploaded to "a" under a name ending in `.png`
- **WHEN** a client requests `/media/<id>`
- **THEN** it receives the status 200, the type `image/jpeg`, the cache header `public, max-age=31536000, immutable` and `nosniff`

#### Scenario: A stored SVG is served under a restrictive policy
- **GIVEN** an SVG uploaded to "a"
- **WHEN** a client requests `/media/<id>`
- **THEN** it receives the type `image/svg+xml` and the policy `default-src 'none'; style-src 'unsafe-inline'; sandbox`

#### Scenario: An unknown image is not found
- **WHEN** a client requests `/media/` followed by 64 hexadecimal digits that name no image, then `/media/..%2Fboard-server.sqlite`
- **THEN** both answers have the status 404

#### Scenario: A page of another origin reads an image
- **GIVEN** a PNG uploaded to "a"
- **WHEN** a client requests `/media/<id>` with the header `Origin: http://localhost:5173`
- **THEN** the answer carries `Access-Control-Allow-Origin: *`

### Requirement: Uploads stay within the quota of the document's owner and the free disk

The server SHALL count each stored image once per owner account, against the owner of each document it was uploaded to or that names it, a guest's upload included. The images of a document count against its creator only, the first owner of its list (spec `owner-auth`), never against its other owners; a document stored before owner accounts existed counts against the admin entry of the whitelist. An owner's quota is the one of its whitelist entry, and the owner quota of the configuration for an owner no longer on the whitelist. An upload that would take an owner beyond its quota SHALL be refused with 507 and `quota-exceeded`, and an upload of new bytes that would leave less free disk than the minimum with 507 and `disk-low`; nothing is stored.

#### Scenario: An upload beyond the quota is refused
- **GIVEN** a server whose admin quota is 1000 bytes, an owner on "a" who uploaded a PNG of 800 bytes
- **WHEN** it uploads another PNG of 300 bytes
- **THEN** it receives the status 507 and the code `quota-exceeded`, and the second PNG is not served

#### Scenario: An image already counted is not counted twice
- **GIVEN** a server whose admin quota is 1000 bytes, an owner on "a" who uploaded a PNG of 800 bytes
- **WHEN** an owner on "b" uploads the same PNG
- **THEN** it receives the status 201

#### Scenario: A guest's upload counts against the owner of the document
- **GIVEN** a server whose admin quota is 1000 bytes, an owner and a guest on "a", the owner having uploaded a PNG of 800 bytes
- **WHEN** the guest uploads another PNG of 300 bytes
- **THEN** it receives the status 507 and the code `quota-exceeded`

#### Scenario: An upload under the minimum free disk is refused
- **GIVEN** a server whose minimum free disk is larger than the free space of its data directory, and an owner on "a"
- **WHEN** it uploads a PNG
- **THEN** it receives the status 507 and the code `disk-low`, and the logs hold a line of level `warn` and event `upload-refused` naming `disk-low`

#### Scenario: Each owner has the quota of its whitelist entry
- **GIVEN** two signed-in owners A (quota 1000 bytes) and B (quota 5000 bytes), A on its board "a" and B on its board "b", each having uploaded a PNG of 800 bytes
- **WHEN** each uploads another PNG of 300 bytes
- **THEN** A receives the status 507 and the code `quota-exceeded`, and B receives the status 201

#### Scenario: The quota of a shared board counts for its creator
- **GIVEN** two signed-in owners A (quota 1000 bytes) and B (quota 5000 bytes), a board "a" created by A with B added to its owner list in the database, and A having uploaded a PNG of 800 bytes on "a"
- **WHEN** B uploads another PNG of 300 bytes on "a"
- **THEN** B receives the status 507 and the code `quota-exceeded`

### Requirement: Unused images are collected

The server SHALL remove a stored image that no stored document, no version of a document (spec `document-versions`) and no board in memory names, on any of its pages, once it has stayed so for the grace delay of the configuration; it SHALL look at the images at the collection interval of the configuration and log each removal. An image named again before the delay ends SHALL be kept, and its count against a quota SHALL end when it is removed.

#### Scenario: An image no document names is collected
- **GIVEN** a server with a grace delay of 0 seconds and a collection interval of 1 second, and an owner on "a" who uploaded a PNG and placed no image of it
- **WHEN** 3 seconds pass
- **THEN** the image is answered 404 and the logs hold an event `media-collected` naming its id

#### Scenario: An image a stored document names is kept
- **GIVEN** a server with a grace delay of 0 seconds and a collection interval of 1 second, an owner on "a" who uploaded a PNG and sent a patch that puts an image naming it, and left, the room unloaded
- **WHEN** 3 seconds pass
- **THEN** the image is still served

#### Scenario: An image named by a board in memory is kept
- **GIVEN** a server with a grace delay of 0 seconds and a collection interval of 1 second, and an owner on "a" who uploaded a PNG and sent a patch that puts an image naming it
- **WHEN** 3 seconds pass while the owner stays
- **THEN** the image is still served

#### Scenario: An image deleted from its board is collected after the delay
- **GIVEN** a server with a grace delay of 2 seconds, a collection interval of 1 second and `version_retention_seconds = 0` (no version holds the image), an owner on "a" whose only image names a PNG
- **WHEN** it sends a patch that deletes the image, and 1 second passes, and then 3 more seconds pass
- **THEN** the PNG is still served after the first second and answered 404 after the next three

#### Scenario: An image a version names is kept
- **GIVEN** a server with a grace delay of 2 seconds (so that a collection pass between the delete and its write does not take the image), a collection interval of 1 second, `version_interval_seconds = 1` and `snapshot_seconds = 1`, an owner on "a" who uploaded a PNG and placed an image naming it, written, and 2 seconds later deleted that image, written, so that a version of "a" names the PNG
- **WHEN** 3 seconds pass
- **THEN** the PNG is still served

#### Scenario: The image of an expired version is collected
- **GIVEN** the board "a" of "An image a version names is kept", on a server with `version_retention_seconds = 1`
- **WHEN** 4 seconds pass
- **THEN** the version is removed and the PNG is answered 404
