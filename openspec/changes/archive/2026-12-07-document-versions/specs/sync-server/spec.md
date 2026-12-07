## MODIFIED Requirements

### Requirement: Every limit comes from the configuration file

The server SHALL read, at start, one configuration file (TOML) holding its listening address, its data directory, the folder of the web page, and every limit: participants per board (default 20), rooms held, largest message, messages queued per participant, messages per second per connection, idle unload delay, snapshot interval, shapes per document, minimum free disk (default 10 GB), the ratio of a limit at which a warning is logged, the storage quota of the server's admin account (default 5 GB) and of every other owner account (default 1 GB), the collection interval of unused images (default one hour) and their grace delay (default one day), the rhythm of the document versions (default one day), their retention (default seven days), the versions kept per document (default 20) and the requests to the version routes per minute of an owner account (default 30) (spec `document-versions`). It SHALL also hold the sign-in of the owners (spec `owner-auth`): the public address of the server, the OpenID Connect providers (Google, Microsoft: issuer, client id, client secret), the session lifetime (default 30 days), the sign-ins in progress held at once (default 1000), `trust_address_roles` (default false, for local development and tests only), and the whitelist, a list of entries each with an e-mail address, an optional quota and an optional `admin` flag; an entry without a quota takes the admin quota when it is the admin entry and the owner quota otherwise. A field left out SHALL take its default; an unknown field, a value of the wrong type, a whitelist entry without an `@` in its address, two entries of the same address, two admin entries, a provider without a public address, a provider issuer that is not `https` (but on a loopback host), or `trust_address_roles = true` with a listening address that is not a loopback address SHALL stop the server at start with a message naming it. There SHALL be no limit on the number of documents of an owner: the storage quota is the only per-owner limit, and the field `max_documents_per_owner` is unknown. A message beyond the rate of its connection SHALL be refused with the error `rate-limited`, like a refused patch. The size limit of an image is the one of the desktop (spec `image-import`), shared and not configured.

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
- **THEN** the session lifetime is 2 592 000 seconds, the sign-ins in progress are 1000, `trust_address_roles` is false, and the whitelist and the providers are empty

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
