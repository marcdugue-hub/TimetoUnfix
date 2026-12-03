# Spec Delta

## MODIFIED Requirements

### Requirement: Every limit comes from the configuration file

The server SHALL read, at start, one configuration file (TOML) holding its listening address, its data directory, the folder of the web page, and every limit: participants per board (default 20), rooms held, largest message, messages queued per participant, messages per second per connection, idle unload delay, snapshot interval, shapes per document, documents per owner (default 100), minimum free disk (default 10 GB), the ratio of a limit at which a warning is logged, the storage quota of the server's admin account (default 5 GB) and of every other owner account (default 1 GB), the collection interval of unused images (default one hour) and their grace delay (default one day). It SHALL also hold the sign-in of the owners (spec `owner-auth`): the public address of the server, the OpenID Connect providers (Google, Microsoft: issuer, client id, client secret), the session lifetime (default 30 days), the sign-ins in progress held at once (default 1000), `trust_address_roles` (default false), and the whitelist, a list of entries each with an e-mail address, an optional quota and an optional `admin` flag; an entry without a quota takes the admin quota when it is the admin entry and the owner quota otherwise. A field left out SHALL take its default; an unknown field, a value of the wrong type, a whitelist entry without an `@` in its address, two entries of the same address, two admin entries, a provider without a public address, or a provider issuer that is not `https` (but on a loopback host) SHALL stop the server at start with a message naming it. A message beyond the rate of its connection SHALL be refused with the error `rate-limited`, like a refused patch. The size limit of an image is the one of the desktop (spec `image-import`), shared and not configured.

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

### Requirement: Uploads stay within the quota of the document's owner and the free disk

The server SHALL count each stored image once per owner account, against the owner of each document it was uploaded to or that names it, a guest's upload included. A document belongs to the owner who created it (spec `owner-auth`), and a document stored before owner accounts existed to the admin entry of the whitelist; an owner's quota is the one of its whitelist entry, and the owner quota of the configuration for an owner no longer on the whitelist. An upload that would take an owner beyond its quota SHALL be refused with 507 and `quota-exceeded`, and an upload of new bytes that would leave less free disk than the minimum with 507 and `disk-low`; nothing is stored.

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
