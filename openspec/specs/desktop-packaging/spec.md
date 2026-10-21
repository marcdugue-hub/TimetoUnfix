# desktop-packaging Specification

## Purpose

Defines what an installable build of the desktop app must keep true, and how a release is assembled from a version tag. The requirements of `desktop-shell` hold for a packaged build as they do for the unpackaged one; these add what only a package can get wrong.

## Requirements

### Requirement: The packaged app is the editor

The system SHALL produce, for macOS, Windows and Linux, a package that starts the same editor as the unpackaged app: one window, the core loaded and running, the page served from the application protocol out of the package, and nothing loaded from the network. Save SHALL write a valid `.ttufx` file from the package. The package SHALL report the product name `unFIX board` and the version of `package.json`.

#### Scenario: The package starts with its core
- **WHEN** the packaged app is started
- **THEN** one window opens, the board is drawn, a shape chosen in the palette and placed on the board appears there, and the page reports no loading error

#### Scenario: Nothing is loaded from the network
- **WHEN** the packaged app starts and the board is used
- **THEN** every request of the page is for the application protocol, and none is for a network address

#### Scenario: Save writes a file from the package
- **WHEN** a shape is placed in the packaged app and the user saves with the native panel answering a path
- **THEN** the file exists at that path with the `.ttufx` extension and opens as a valid archive holding a manifest and a document

#### Scenario: The package names itself
- **WHEN** the packaged app is started
- **THEN** the application reports the name `unFIX board` and the version written in `package.json`

### Requirement: A packaged build has no test hook and no developer tools

The system SHALL ignore the test launch setting in a packaged build, whatever the environment or the arguments say, and SHALL NOT offer the developer tools menu.

#### Scenario: The test launch setting is ignored
- **WHEN** the packaged app is started with the test launch setting in its environment
- **THEN** `window.__e2e` is not defined and the page address has no test query

#### Scenario: No developer tools menu
- **WHEN** the packaged app has started
- **THEN** its application menu has no View menu with the developer tools

### Requirement: The package carries the license notices

The system SHALL ship, with every package, the license of Electron and the notices of Chromium (`LICENSE.electron.txt` and `LICENSES.chromium.html`), the notice of the bundled third-party artwork (`THIRD_PARTY_NOTICES`) and the project's own licenses (`LICENSE-MIT` and `LICENSE-APACHE`).

#### Scenario: Electron and Chromium notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE.electron.txt` and `LICENSES.chromium.html` are in it, next to the application (inside the application bundle on macOS)

#### Scenario: Project and artwork notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE-MIT`, `LICENSE-APACHE` and `THIRD_PARTY_NOTICES` are in it, and the app serves `THIRD_PARTY_NOTICES` as plain text

### Requirement: A release is built from a version tag

The system SHALL build a release only from a tag `v<version>` whose version is the one in `package.json`, and SHALL refuse a tag that disagrees. A tag with a pre-release suffix (`v0.2.0-rc.1`) SHALL be published as a pre-release. A release SHALL be created as a draft, and SHALL never be published by the workflow.

#### Scenario: The tag and the version agree
- **WHEN** the tag is `v0.1.0` and `package.json` says `0.1.0`
- **THEN** the check passes and the release is not a pre-release

#### Scenario: The tag and the version disagree
- **WHEN** the tag is `v0.2.0` and `package.json` says `0.1.0`
- **THEN** the check fails with a message naming both, and nothing is built or published

#### Scenario: A pre-release tag
- **WHEN** the tag is `v0.2.0-rc.1` and `package.json` says `0.2.0-rc.1`
- **THEN** the check passes and the release is marked as a pre-release

### Requirement: A release lists the checksum of every file

The system SHALL publish with each release a `SHA256SUMS.txt` that holds one line per released file, in the format `sha256sum --check` reads.

#### Scenario: The checksums verify
- **WHEN** a manual run of the packaging workflow has finished
- **THEN** its collected artifacts hold the installers and a `SHA256SUMS.txt` whose lines all verify with `sha256sum --check`, and the file lists every installer and no other file
