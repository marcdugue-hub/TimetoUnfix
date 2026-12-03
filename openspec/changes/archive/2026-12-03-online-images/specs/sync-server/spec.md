## ADDED Requirements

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

The server SHALL count each stored image once per owner account, against the owner of each document it was uploaded to or that names it, a guest's upload included. Until owner accounts exist (#246) every document belongs to the server's admin account. An upload that would take an owner beyond its quota SHALL be refused with 507 and `quota-exceeded`, and an upload of new bytes that would leave less free disk than the minimum with 507 and `disk-low`; nothing is stored.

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

### Requirement: Unused images are collected

The server SHALL remove a stored image that no stored document and no board in memory names, on any of its pages, once it has stayed so for the grace delay of the configuration; it SHALL look at the images at the collection interval of the configuration and log each removal. An image named again before the delay ends SHALL be kept, and its count against a quota SHALL end when it is removed.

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
- **GIVEN** a server with a grace delay of 2 seconds and a collection interval of 1 second, an owner on "a" whose only image names a PNG
- **WHEN** it sends a patch that deletes the image, and 1 second passes, and then 3 more seconds pass
- **THEN** the PNG is still served after the first second and answered 404 after the next three

## MODIFIED Requirements

### Requirement: Every limit comes from the configuration file

The server SHALL read, at start, one configuration file (TOML) holding its listening address, its data directory, the folder of the web page, and every limit: participants per board (default 20), rooms held, largest message, messages queued per participant, messages per second per connection, idle unload delay, snapshot interval, shapes per document, minimum free disk (default 10 GB), the ratio of a limit at which a warning is logged, the owner whitelist and the quotas of owners, the storage quota of the server's admin account (default 5 GB) and of every other owner account (default 1 GB), the collection interval of unused images (default one hour) and their grace delay (default one day). A field left out SHALL take its default; an unknown field or a value of the wrong type SHALL stop the server at start with a message naming it. A message beyond the rate of its connection SHALL be refused with the error `rate-limited`, like a refused patch. The size limit of an image is the one of the desktop (spec `image-import`), shared and not configured.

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

#### Scenario: The image limits take their defaults
- **WHEN** the server reads a configuration file that sets none of the image limits
- **THEN** the admin quota is 5 000 000 000 bytes, the quota of another owner 1 000 000 000 bytes, the collection interval 3600 seconds and the grace delay 86 400 seconds
