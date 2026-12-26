# desktop-packaging Specification

## Purpose

Defines what an installable build of the desktop app must keep true, and how a release is assembled from a version tag. The requirements of `desktop-shell` hold for a packaged build as they do for the unpackaged one; these add what only a package can get wrong.

## Requirements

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

### Requirement: A packaged build has no test hook and no developer tools

The system SHALL ignore the test launch setting in a packaged build, whatever the environment or the arguments say, and SHALL NOT offer the developer tools menu.

#### Scenario: The test launch setting is ignored
- **WHEN** the packaged app is started with the test launch setting in its environment
- **THEN** `window.__e2e` is not defined and the page address has no test query

#### Scenario: No developer tools menu
- **WHEN** the packaged app has started
- **THEN** its application menu has no View menu with the developer tools

### Requirement: The package carries the license notices

The system SHALL ship, with every package, the license of Electron and the notices of Chromium (`LICENSE.electron.txt` and `LICENSES.chromium.html`), the notices of the bundled third-party artwork and fonts (`THIRD_PARTY_NOTICES`, which holds the notice of the Fluent Emoji faces, the SIL Open Font License notice of each of the six bundled fonts, the text fonts Inter, Lora, Caveat and JetBrains Mono and the fonts of the sign-in buttons Roboto and Selawik, and the notice of the official unFIX cards: origin, copyright holder, license and link) and the project's own licenses (`LICENSE-MIT` and `LICENSE-APACHE`). Every font family the packaged page declares SHALL have its notice in `THIRD_PARTY_NOTICES`, and `THIRD_PARTY_NOTICES` SHALL hold no SIL Open Font License notice for a font the package does not ship.

#### Scenario: Electron and Chromium notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE.electron.txt` and `LICENSES.chromium.html` are in it, next to the application (inside the application bundle on macOS)

#### Scenario: Project and artwork notices are in the package
- **WHEN** the files of the package of each system are listed
- **THEN** `LICENSE-MIT`, `LICENSE-APACHE` and `THIRD_PARTY_NOTICES` are in it, and the app serves `THIRD_PARTY_NOTICES` as plain text

#### Scenario: The font notices are in the package
- **WHEN** the packaged app has started and serves `THIRD_PARTY_NOTICES`
- **THEN** the font families its page declares are exactly Inter, Lora, Caveat, JetBrains Mono, Roboto and Selawik, the text names each of the six, and it holds exactly six SIL Open Font License notices, one per bundled font

#### Scenario: The cards notice is in the package
- **WHEN** the packaged app serves `THIRD_PARTY_NOTICES`
- **THEN** the text names the official unFIX cards, "M3K", the license "CC BY-NC-SA" and a link, and says that the pictures are bundled unchanged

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

### Requirement: The package carries the four fonts

The system SHALL ship the four fonts of `text-style` — Inter, Lora, Caveat and JetBrains Mono, latin subset, weights 400 and 700 and the italics that exist — inside the package, next to the page, and SHALL draw them with nothing loaded from the network: every font file SHALL come from the application protocol, and the content security policy of the packaged app SHALL allow the font files of the application and no other source. A font of a shape SHALL be drawn in the packaged app exactly as in the unpackaged one, at every zoom.

#### Scenario: Each font is drawn in the packaged app
- **WHEN** a Post-it is given each of the four fonts in turn in the packaged app
- **THEN** the drawn text takes the family Inter, Lora, Caveat and JetBrains Mono in turn and the page reports no loading error

#### Scenario: The fonts are loaded from the application protocol
- **WHEN** the packaged app has drawn a text in each of the four fonts
- **THEN** the four families are reported as loaded by the page, and every request of the page is for the application protocol

### Requirement: The package declares the document type of its files

The system SHALL declare the `.ttufx` type as a document type of the application in the configuration
of the package, so that macOS, Windows and Linux hand a `.ttufx` file to the application: the
extension `ttufx`, a name and a description of the type, the role of an editor, the icon of the
application, and the mime type `application/x-ttufx` where the system has one — which the package of
Linux carries. The type SHALL be declared once, by the packaging configuration, and not by a second
mechanism next to it. Installing the package SHALL be enough to declare it, for the user who
installed it, with no administrator rights on Windows (the install stays per-user); an unsigned build
may still need the confirmation of the system before it becomes the default application of the type.
The packaged smoke SHALL still pass, and it SHALL check the declaration of the type on the system
whose package carries it in a file the test can read.

#### Scenario: The package declares the .ttufx type

- **WHEN** the configuration of the package is read
- **THEN** it declares the extension `ttufx` with a name, a description, the editor role, the icon of the application and the mime type `application/x-ttufx`, and that declaration appears once

#### Scenario: The macOS app declares its document type

- **WHEN** the packaged macOS app is read as a bundle
- **THEN** its `Info.plist` declares the extension `ttufx` with the editor role, and the packaged smoke finds it

### Requirement: The package carries the official cards

The system SHALL ship the 161 official card pictures of `assets/cards/` (82 English and 79 French, see `unfix-cards`) inside the package of every system, next to the page, and SHALL read them only from the application protocol: every card file requested by the packaged app SHALL come from the application protocol, with nothing loaded from the network, and the content security policy of the packaged app SHALL NOT be widened for them. A card SHALL be shown in the dialog, added to the board and drawn in the packaged app exactly as in the unpackaged one. The cards SHALL NOT be loaded when the app starts: the packaged app SHALL request no card file before the cards dialog is opened. The growth of the package by the cards SHALL be written in the change that adds them and in `assets/README.md`.

#### Scenario: A card is added in the packaged app
- **WHEN** the packaged app is started, the user presses the Cards button and then the thumbnail of the first card of the Crew Types deck
- **THEN** one card is on the board with its picture loaded without an error and its banner under it, and the dialog is still open

#### Scenario: The card files come from the application protocol
- **WHEN** the packaged app has shown the Crew Types tab and added a card
- **THEN** every request of the page for a card file was for the application protocol, and the page reports no loading error

#### Scenario: A French document adds a French card in the packaged app
- **WHEN** the packaged app is started, the user chooses Français in the Language selector of the Properties dialog, and adds the first card of the Crew Types deck
- **THEN** the card shows the French picture and a French banner

#### Scenario: The cards are not loaded at start
- **WHEN** the packaged app has started and drawn a shape without the cards dialog being opened
- **THEN** the page has requested no card file

#### Scenario: The policy is unchanged
- **WHEN** the content security policy of the packaged app is read
- **THEN** it is the same string as before the cards: no source was added for them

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
installer and no other file. On macOS the running packaged app SHALL be registered by the system
from its bundle `TimeToUnfix.app` under the name `TimeToUnfix`, so that the Dock (which labels a
running application by the file name of its bundle), the menu bar and the application switcher
all say TimeToUnfix.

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

#### Scenario: macOS: the system names the packaged app TimeToUnfix
- **WHEN** the packaged app is started on macOS in a graphical login session (outside one the system registers no running application, and the check is reported as skipped with that reason, never as passed)
- **THEN** the bundle path that the system reports for the running application ends with `/TimeToUnfix.app`, and the name it reports for it is `TimeToUnfix`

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

### Requirement: The application has its own icon

The system SHALL draw the icon of the application from one source of truth, `build/icon.svg`: the original artwork of the project that the owner chose on 2026-11-04, "the bars over the Base" (a 1024 by 1024 canvas, a deep indigo rounded square of 824 by 824 with a margin of 100, a light elliptical ring, and four rounded bars over it in Crew colors of the visual norm, V2 in `unfix/02-lire-le-schema.md`: Governance, two Value Streams and Platform, overhanging the ring as in rule L3). The artwork SHALL use no unFIX logo, no pictogram of `assets/pictos/` and no Microsoft Office icon. A script run by `npm run build:icon` SHALL generate from that file, and only from it, `build/icon.png` (1024 by 1024), `build/icon.icns` for macOS, `build/icon.ico` for Windows (16, 32, 48, 64, 128 and 256 pixels) and the PNG set Linux needs (`build/icons/<n>x<n>.png`, from 16 to 1024 pixels). The generated files SHALL be committed, each under 20 MB. Running the script a second time SHALL change no file. The origin and the license of the artwork (original work of the project, the license of the code) SHALL be recorded in `assets/README.md`, and no document of the repository SHALL call the icon a placeholder.

#### Scenario: The source is the chosen artwork
- **WHEN** `build/icon.svg` is read
- **THEN** it is a 1024 by 1024 SVG titled `TimeToUnfix` holding the indigo tile of 824 by 824 at 100, the ring, and the four bars in `#5abdfa`, `#fad45a`, `#fad45a` and `#5afa84`, and it holds no `image` element, no reference to another file and no remark calling it a placeholder

#### Scenario: The generated files exist with their sizes
- **WHEN** `npm run build:icon` has run
- **THEN** `build/icon.png` is a PNG of 1024 by 1024 pixels, `build/icon.ico` exists and lists the sizes 16, 32, 48, 64, 128 and 256, `build/icon.icns` exists and holds the sizes 16 to 1024, `build/icons/` holds a square PNG of each of 16, 32, 48, 64, 128, 256, 512 and 1024 pixels, and no file is larger than 20 MB

#### Scenario: Generating twice changes nothing
- **WHEN** `npm run build:icon` is run twice in a row
- **THEN** every generated file has the same bytes after the second run as after the first

#### Scenario: The origin of the artwork is recorded
- **WHEN** `assets/README.md`, `docs/open-questions.md` and the decision records are read
- **THEN** `assets/README.md` has a row for the application icon saying that it is original work of the project under the license of the code, and no live document of the repository (the README, `docs/` outside the dated records, `assets/`, `build/`) still calls the icon of the application a placeholder

### Requirement: The icon is shown where the application shows one

The system SHALL use the icon of the application in the package of each system, in the window of Linux and Windows, in the Dock in development on macOS and as the favicon of the web build. The configuration of the package SHALL name the icon files explicitly for the three systems, and the package SHALL carry the image the window is given as a resource next to the application. The shell SHALL give the icon to every window it opens on Linux and Windows, from the resource in a package and from `build/` when unpackaged, and SHALL set the Dock icon on macOS when the application is not packaged (a package gets its icon from its bundle). The page SHALL declare the icon as its favicon, served by the application protocol in the packaged app, with the Content Security Policy unchanged. The Help dialog SHALL stay as it is: it shows no icon.

#### Scenario: The package holds the icon files
- **WHEN** the files of the package of each system are listed
- **THEN** the macOS bundle holds the `.icns` file named by its `Info.plist` (`CFBundleIconFile`), the resources of the Windows and Linux packages hold `icon.png`, a 1024 by 1024 image that the application loads without an error, and the configuration of the package names `build/icon.icns`, `build/icon.ico` and `build/icons`

#### Scenario: The window is given the icon on Linux and Windows
- **WHEN** a window is opened on Linux or Windows, packaged or not
- **THEN** it is created with the icon image (the resource of the package, or `build/icon.png` unpackaged), and the packaged smoke finds that image in the package and loads it as a non-empty image

#### Scenario: The Dock shows the icon in development on macOS
- **WHEN** the unpackaged application starts on macOS
- **THEN** the Dock icon is set from `build/icon.png`, and a packaged application does not set it

#### Scenario: The web build declares the favicon
- **WHEN** the page of the web build is loaded
- **THEN** its head declares an icon link, the address it names answers with an SVG image, and the page reports no loading error

#### Scenario: The favicon comes from the application protocol
- **WHEN** the packaged app starts
- **THEN** the favicon of the page, if requested, is requested from the application protocol, no request of the page is for a network address, and the content security policy is the same string as before the icon

### Requirement: The packaged app writes a PDF

The system SHALL write a PDF from the packaged app as it does from the unpackaged one (see "A PDF is printed by the shell from the pages the page built" in `desktop-shell`): the Export dialog of the package SHALL offer the PDF format enabled, and a PDF of the presentation SHALL be a file that begins with `%PDF-`, ends with `%%EOF` and holds one page per slide, printed with nothing loaded from the network, the requests of the page all being for the application protocol.

#### Scenario: The packaged app writes a PDF of the presentation
- **WHEN** in the packaged app the user creates two frames with the Frame tile, places a shape, chooses PDF and the Scope Presentation in the Export dialog and exports, the native save dialog answering a path
- **THEN** the file at that path begins with `%PDF-`, ends with `%%EOF` and holds exactly two pages, and every request of the page is for the application protocol

### Requirement: The package carries the command-line tool

The system SHALL ship the command-line tool of `agent-cli` in the package of every system, as the executable resource `bin/ttufx` (`bin/ttufx.exe` on Windows), built natively for the system and the architecture of the package, and printing the version of `package.json`. Packaging SHALL fail, naming `npm run build:cli` (which builds the binary for the local machine), rather than produce a package without it.

#### Scenario: The package holds the command-line tool
- **WHEN** the resources of the packaged app are listed
- **THEN** they hold `bin/ttufx` (`bin/ttufx.exe` on Windows), a file that the system can execute

#### Scenario: The packaged command-line tool prints the package version
- **WHEN** the packaged smoke runs the `bin/ttufx` of the package with `version`
- **THEN** it exits with 0 and prints the version written in `package.json`

#### Scenario: Packaging refuses a package without its command-line tool
- **WHEN** the packaging step is given an unpacked application whose resources hold no `bin/ttufx` for its system and architecture
- **THEN** it fails with a message naming the missing file and `npm run build:cli`

### Requirement: The packaged command-line tool renders with its app

The `bin/ttufx` of a package SHALL find the app it ships in, with no `--app` and no `TTUFX_APP`, and SHALL render with it while the packaged app is open, writing the output it is asked for and nothing in the package.

#### Scenario: The packaged command-line tool renders a page
- **WHEN** the packaged app is open, and the packaged smoke writes a small file with `bin/ttufx new` and `bin/ttufx apply`, then runs `bin/ttufx render` of it with `--page 1 --out page.png --json` with no `TTUFX_APP` in its environment
- **THEN** it exits with 0, `page.png` begins with the PNG signature and has a width and a height greater than 0, and the packaged app still holds its one window

### Requirement: The package carries the agent skill

The system SHALL ship the skill of `agent-skill` in the package of every system, as the resource folder `skill/timetounfix/`, a copy of `agent/skill/timetounfix/` of the repository at the version of the package, so that the skill an app installs always matches that app.

#### Scenario: The package holds the agent skill
- **WHEN** the packaged smoke lists the resources of the packaged app while it runs
- **THEN** they hold `skill/timetounfix/SKILL.md`, byte-identical to `agent/skill/timetounfix/SKILL.md` of the repository, `skill/timetounfix/references/unfix-modelling.md` and the six recipes of `skill/timetounfix/recipes/`

### Requirement: An AppImage starts where the Chromium sandbox helper cannot work

On Linux the packaged executable `TimeToUnfix` SHALL be a launcher that starts the Electron binary `TimeToUnfix.bin` beside it, keeping every argument as given. When it runs from an AppImage (an `AppRun` file beside it) on a system that refuses unprivileged user namespaces (`unshare -Ur true` fails), it SHALL add `--no-sandbox`, the probe of electron-builder's own AppRun; otherwise it SHALL keep the Chromium sandbox. The command-line tool SHALL start the app through it.

#### Scenario: The launcher turns the sandbox off in an AppImage where user namespaces are refused

- **WHEN** the launcher of a packed Linux app runs with an `AppRun` file beside it, on a system where `unshare -Ur true` fails, with the arguments `--render=job.json` and `a b.ttufx`
- **THEN** it starts `TimeToUnfix.bin` with `--no-sandbox`, `--render=job.json` and `a b.ttufx`

#### Scenario: The launcher keeps the sandbox in an AppImage where user namespaces work

- **WHEN** the launcher runs with an `AppRun` file beside it, on a system where `unshare -Ur true` succeeds, with the argument `plan.ttufx`
- **THEN** it starts `TimeToUnfix.bin` with `plan.ttufx` only

#### Scenario: The launcher keeps the sandbox outside an AppImage

- **WHEN** the launcher runs with no `AppRun` file beside it, on a system where `unshare -Ur true` fails, with the argument `plan.ttufx`
- **THEN** it starts `TimeToUnfix.bin` with `plan.ttufx` only

#### Scenario: Only the Linux package gets a launcher

- **WHEN** the afterPack hook packs the app for macOS or Windows
- **THEN** the executable of the app is left as electron-builder wrote it
