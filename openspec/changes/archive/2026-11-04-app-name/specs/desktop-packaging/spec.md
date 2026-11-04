## MODIFIED Requirements

### Requirement: The packaged app is the editor

The system SHALL produce, for macOS, Windows and Linux, a package that starts the same editor as the unpackaged app: one window, the core loaded and running, the page served from the application protocol out of the package, and nothing loaded from the network. Save SHALL write a valid `.ttufx` file from the package. The package SHALL report the product name `TimeToUnfix` and the version of `package.json`.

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
- **THEN** the application reports the name `TimeToUnfix` and the version written in `package.json`

## ADDED Requirements

### Requirement: The package carries the product name

The system SHALL name every packaged artifact after the product, **TimeToUnfix**: the application
bundle of macOS (`TimeToUnfix.app`, whose executable is `Contents/MacOS/TimeToUnfix`), the
executable of Windows (`TimeToUnfix.exe`), the executable of Linux (`TimeToUnfix`, in the
`/opt/TimeToUnfix` folder of the deb and in the AppImage), the entry of the application menu of
Linux, and every installer and package file (`TimeToUnfix-<version>-<os>-<arch>.<ext>`: dmg,
NSIS installer, AppImage and deb). The document type of the application SHALL carry the same name
(`TimeToUnfix document`, see "The package declares the document type of its files"). The npm
package name `timetounfix`, the application id `io.github.marcdugue-hub.timetounfix` and the
extension `.ttufx` SHALL stay as they are. The workflows and the scripts that name a packaged file
(`package.yml`, `package-smoke.yml`, `package-linux.yml`, the checksum line, the gate of the
batch) SHALL use the new names, and the checksum file of a release SHALL still list every
installer and no other file.

#### Scenario: The executable has the product name
- **WHEN** the unpacked package of macOS, Windows or Linux is listed
- **THEN** the executable is `TimeToUnfix.app/Contents/MacOS/TimeToUnfix`, `TimeToUnfix.exe` or `TimeToUnfix` in the unpacked folder, and the packaged smoke starts the application from that path

#### Scenario: The installers carry the product name
- **WHEN** the package of each system is built for version `0.1.0`
- **THEN** the installer files are named `TimeToUnfix-0.1.0-<os>-<arch>.<ext>`, none is named after the old name, and the checksum file lists exactly those files

#### Scenario: The Linux package installs under the product name
- **WHEN** the files of the deb are listed
- **THEN** the executable is `/opt/TimeToUnfix/TimeToUnfix`, and the application menu entry is named `TimeToUnfix`

#### Scenario: The document type carries the product name
- **WHEN** the packaged macOS app is read as a bundle
- **THEN** its `Info.plist` names the document type `TimeToUnfix document` and the bundle `TimeToUnfix`

### Requirement: The old product name does not come back

The system SHALL fail a unit test (`npm run test:unit`) when the old product name, "unFIX board",
in any capitalisation, is written in the page, the shell, the core crates, the tests, the end to end
helpers, the workflows, the scripts, the skills, `docs/` (except the records of `docs/decisions/`,
which are history), the pictograms, `index.html`, `README.md`, `AGENTS.md`, `package.json` or
`electron-builder.yml`. The archived OpenSpec changes, the records of `docs/decisions/` and the
git history are not read by the test. The word "unFIX" alone SHALL stay allowed, since it names the
organization model.

#### Scenario: The old name does not come back
- **WHEN** the unit tests run on the repository
- **THEN** no file of the paths above holds the old name, and a file that did would fail the test and be named in its message

#### Scenario: The test reads what it should
- **WHEN** the test is given a folder holding one file that writes the old name in capitals and one that writes only "unFIX" or "TimeToUnfix"
- **THEN** it reports the first file and not the second
