# agent-cli Specification

## Purpose

Lets an agent or a script create, read and change `.ttufx` files from a terminal, without opening the app, through `ttufx`, a native command-line tool shipped with the app that applies the command language of `agent-commands` under the rules of the editor and writes files with the codec of the app.

## Requirements

### Requirement: The command line offers its subcommands and its help

The system SHALL ship a command-line tool `ttufx` with the subcommands `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render`, `version` and `mcp`, in English. `ttufx help`, `ttufx --help` and `--help` after a subcommand SHALL print its usage and exit with 0. An unknown subcommand, an unknown option or a missing argument SHALL print the usage on the standard error and exit with 2, touching no file. `ttufx mcp` takes no argument and serves the MCP protocol of `agent-mcp` until its standard input ends.

#### Scenario: The help lists the subcommands and the exit codes
- **WHEN** `ttufx --help` is run
- **THEN** it exits with 0 and prints each of the nine subcommands, the exit codes 0, 1, 2, 3 and 4 with their meaning, and a note saying that a file open in the app may be written and that the app does not see the change until the file is opened again, while `ttufx mcp` drives the open app live

#### Scenario: An unknown subcommand is a usage error
- **WHEN** `ttufx explode plan.ttufx` is run
- **THEN** it exits with 2, the standard error names the subcommands, and no file is created

#### Scenario: A missing file argument is a usage error
- **WHEN** `ttufx describe` is run with no file
- **THEN** it exits with 2 and the standard error shows the usage of `describe`

#### Scenario: The help of mcp names the live mode
- **WHEN** `ttufx mcp --help` is run
- **THEN** it exits with 0, and its usage names the file tools, the live tools, `TTUFX_TOKEN`, `TTUFX_SOCKET` and the preference "Allow agents to control TimeToUnfix"

#### Scenario: Mcp takes no argument
- **WHEN** `ttufx mcp plan.ttufx` is run
- **THEN** it exits with 2 and the standard error shows the usage of `mcp`

### Requirement: The command line has documented exit codes and a JSON output

Every run SHALL exit with 0 when it succeeded, 1 when a command or the commands could not be applied or the target of a render cannot be drawn, 2 for a usage error, 3 for a file that cannot be read, decoded or written, and 4 when the app that renders could not be found, could not be started or failed to render. Every subcommand SHALL accept `--json`, and SHALL then print exactly one JSON value on the standard output, an error included; without it, the output SHALL be text for a reader and errors SHALL go to the standard error.

#### Scenario: Every JSON output parses
- **WHEN** `new`, `apply`, `describe`, `kinds`, `schema`, `validate` and `version` are each run with `--json` on a file written by `ttufx new`
- **THEN** each exits with 0 and its standard output parses as one JSON value

#### Scenario: A missing file is a file error
- **WHEN** `ttufx apply missing.ttufx commands.json --json` is run where no file `missing.ttufx` exists
- **THEN** it exits with 3, the output is a JSON error naming the file, and no file `missing.ttufx` is created

### Requirement: New writes a new document

`ttufx new <file>` SHALL write a document of one empty page named "Page 1", with the default settings of a new document of the app, no language recorded unless `--lang fr` or `--lang en` is given, and the title of `--title` when it is given. It SHALL refuse to overwrite an existing file (exit 3) and SHALL refuse any other language (exit 2).

#### Scenario: A new document is described with one empty page
- **WHEN** `ttufx new plan.ttufx` is run and then `ttufx describe plan.ttufx --json`
- **THEN** both exit with 0, the description holds one page named "Page 1", current, with no element, and no warning

#### Scenario: A new document takes its language and its title
- **WHEN** `ttufx new plan.ttufx --lang fr --title "Retail"` is run and the file is described
- **THEN** the document records the language `fr` and the title "Retail"

#### Scenario: New does not overwrite a file
- **WHEN** `ttufx new plan.ttufx` is run where `plan.ttufx` already exists
- **THEN** it exits with 3 and the existing file is byte-identical to what it was

#### Scenario: An unknown language is a usage error
- **WHEN** `ttufx new plan.ttufx --lang de` is run
- **THEN** it exits with 2 and no file is created

### Requirement: Apply applies the commands in order and writes the file

`ttufx apply <file> [<commands> | -]` SHALL read the commands from the file named, or from the standard input when it is `-` or absent, as a JSON array of commands or as JSON Lines (one command per non-blank line), apply them in order to the document of the file under the rules of `agent-commands`, write the file once when all succeeded, and print the result of each command, with its index from 0 and the ids it created.

#### Scenario: Apply creates a Base with Crews and prints the ids
- **WHEN** a file written by `ttufx new` receives, by `ttufx apply --json`, a command that creates the Base "Acme" holding a Platform Crew and a Value Stream Crew (`unfix/03-crews.md`)
- **THEN** it exits with 0, the output holds one result with three created ids, and `ttufx describe --json` shows the Base "Acme" with the two Crews as its children, under the ids printed

#### Scenario: Commands are read as a JSON array
- **WHEN** a commands file holds a JSON array of two commands that each create a Base, and it is applied
- **THEN** the output holds two results, with indexes 0 and 1, and the document holds two Bases

#### Scenario: Commands are read as JSON Lines
- **WHEN** a commands file holds the same two commands one per line, with a blank line between them, and it is applied
- **THEN** the output holds two results and the document holds two Bases, as with the array

#### Scenario: Commands are read from the standard input
- **WHEN** the same JSON Lines are given on the standard input with `ttufx apply plan.ttufx -`
- **THEN** the document holds two Bases

#### Scenario: Commands act on the current page of the run
- **WHEN** a run applies `{"op":"createPage","name":"Ideas"}` then `{"op":"create","kind":"postIt","text":"Idea"}` to a new document
- **THEN** the Post-it is on the page "Ideas" and "Page 1" holds nothing

### Requirement: Apply is all or nothing for one run

When a command of a run fails, `ttufx apply` SHALL stop at that command, SHALL leave the file byte-identical to what it was, and SHALL exit with 1, printing the results of the commands before it, then the index of the failing command and its error (code, message, pointer and the data of `agent-commands`). Commands that cannot be read as JSON SHALL fail the same way, with the code `invalidCommand`, before any command is applied.

#### Scenario: A failing command at index 3 leaves the file byte-identical
- **WHEN** a run of five commands, whose command at index 3 creates a Crew in a Post-it, is applied to a file
- **THEN** it exits with 1, the output names the index 3, the code `notAContainer` and the pointer `/in`, the file is byte-identical to what it was before the run, and the commands at indexes 0 to 2 are not in it

#### Scenario: Unreadable commands change nothing
- **WHEN** a JSON Lines input whose second line is `{"op":` is applied
- **THEN** it exits with 1 with the code `invalidCommand` and the index 1, and the file is byte-identical to what it was

#### Scenario: An empty run writes nothing
- **WHEN** an empty JSON array is applied to a file
- **THEN** it exits with 0, prints no result, and the file is byte-identical to what it was

### Requirement: The command line writes a file safely

`ttufx` SHALL write a file by writing a temporary file in the same folder and renaming it over the file, so that an interrupted or failed run leaves either the old file or the new one, never a partial file, and SHALL leave no temporary file behind after a run, successful or not.

#### Scenario: No temporary file is left behind
- **WHEN** a successful run and a failing run of `ttufx apply` are made on a file alone in its folder
- **THEN** the folder holds only that file after each run

#### Scenario: A write that fails leaves the file as it was
- **WHEN** a valid run is applied to a file whose folder cannot be written (Linux and macOS)
- **THEN** it exits with 3, the file is byte-identical to what it was, and no other file is in the folder

### Requirement: Apply takes an image by its path or by its bytes

An image of a command (`agent-commands`, "An image is created from its bytes") SHALL be accepted by `ttufx apply` as `{"path": ...}`, with an optional `name` (the file name by default), as well as by its base64 bytes. A relative path SHALL be read from the folder of the commands file, or from the working directory for the standard input. The bytes SHALL be taken in exactly as the app takes them in, by the same code.

#### Scenario: An image from a path and from its bytes give the same asset
- **WHEN** a run creates one image with `{"path":"logo.png"}`, a PNG of 4 by 2 pixels next to the commands file, and another run creates one with the base64 of the same bytes
- **THEN** both images have the same size, and both files hold one asset with the same identity

#### Scenario: An image path that cannot be read is refused
- **WHEN** a command creates an image with `{"path":"nothing.png"}` and no such file exists
- **THEN** it exits with 1 with the code `invalidValue`, the pointer `/image/path` and a message naming the path, and the file is byte-identical to what it was

#### Scenario: An image path to a file that is not an image is refused
- **WHEN** a command creates an image whose path names a text file
- **THEN** it exits with 1 with the code `invalidImage` and the pointer `/image/data`, and the file is byte-identical to what it was

### Requirement: The command line refuses the official cards

`ttufx apply` SHALL refuse, in this version, a command whose element, child or item names an official card (`card`, `agent-commands`, "The board resolves the official cards of a command"), with the code `unsupportedKind`, the pointer of its `card` member and a message saying to place the card in the app, before any command of the run is applied.

#### Scenario: A card is refused by the command line
- **WHEN** a run creates a Base and then, in it, the card `{"deck":"crew-types","file":"001-value-stream-crew.png"}` of the Value Stream Crew (`unfix/cartes/README.md`)
- **THEN** it exits with 1 with the code `unsupportedKind`, the index 1 and the pointer `/card`, the message names the app, and the file is byte-identical to what it was

### Requirement: Describe prints the document and its warnings

`ttufx describe <file>` SHALL print the description of `agent-commands` ("Describe gives the document as a tree", "Describe warns about what breaks the unFIX norm"): the indented text form by default, the JSON form with `--json`. It SHALL not change the file.

#### Scenario: Describe prints the text form
- **WHEN** a file holding the Base "Acme" with the Crew "Payments" is described
- **THEN** the output holds a line naming the page, then a line for the Base and an indented line for the Crew, each with its id, kind and label, and the file is byte-identical to what it was

#### Scenario: Describe prints the warnings
- **WHEN** a file holding a Crew with no parent is described, in text and with `--json`
- **THEN** both outputs hold one `orphan` warning naming the Crew (`unfix/03-crews.md`)

### Requirement: Kinds and schema print the vocabulary and the language

`ttufx kinds` SHALL print the kinds of `agent-commands` ("Kinds lists the vocabulary of the definitions table"), one line per kind, or the list in JSON with `--json`. `ttufx schema` SHALL print the JSON Schema of the language, extended with the image by path of the command line, and nothing else.

#### Scenario: Kinds lists every kind of the table
- **WHEN** `ttufx kinds --json` and `ttufx kinds` are run
- **THEN** the JSON list holds one entry per row of the definitions table, in its order, with `crewPlatform` among them, and the text holds one line per entry starting with its key

#### Scenario: The schema is a valid JSON Schema
- **WHEN** `ttufx schema` is run
- **THEN** its output is a JSON Schema that is valid against its meta-schema, accepts a command of each of the sixteen operations, and refuses an object whose `op` is none of them

#### Scenario: The schema accepts an image by path
- **WHEN** a command that creates an image with `{"path":"logo.png"}` is validated against the output of `ttufx schema`
- **THEN** it is valid, and the same command with an image that has neither `path` nor `data` is not

### Requirement: Validate reports what is wrong with a file

`ttufx validate <file>` SHALL read the file as the app opens it and SHALL report: the reason a file cannot be opened (`invalidFile`, `fileFormatTooNew`), with exit 3; otherwise the warnings of the description, with exit 0, since a warning never blocks. It SHALL not change the file.

#### Scenario: A valid file is reported with its warnings
- **WHEN** a file holding a Crew with no parent is validated
- **THEN** it exits with 0 and reports one `orphan` warning, and the file is byte-identical to what it was

#### Scenario: A file that is not a document is refused
- **WHEN** a text file named `notes.ttufx` is validated
- **THEN** it exits with 3 and reports the code `invalidFile`

#### Scenario: A file of a newer format is refused
- **WHEN** a file whose manifest declares a format version newer than the one this build knows is validated
- **THEN** it exits with 3 and reports the code `fileFormatTooNew`

### Requirement: The command line has the version of the app

`ttufx version` SHALL print the version of `package.json`, and every file `ttufx` writes SHALL record that version as the version of the application in its manifest.

#### Scenario: Version prints the version of package.json
- **WHEN** `ttufx version` and `ttufx version --json` are run
- **THEN** the first prints the version written in `package.json` and the second a JSON object whose `version` is that version

#### Scenario: A written file records the version
- **WHEN** `ttufx new plan.ttufx` is run and its manifest is read
- **THEN** its application version is the version written in `package.json`

### Requirement: A file written by the command line opens in the app

A file written by `ttufx new` and `ttufx apply` SHALL open in the app through Open like any file, its elements drawn where the document puts them and its texts laid out by the page (`agent-commands`, "A text that no page measured is laid out by the page").

#### Scenario: A file written by ttufx opens with its elements drawn
- **WHEN** `ttufx` writes a file holding the Base "Acme" with two Crews and a Post-it of ten lines of text, and the user opens it through the real chooser of Open
- **THEN** the new window draws the Base and the two Crews at the places the document gives, the Post-it as high as its text needs, the history is empty and the document is not modified

### Requirement: Render takes one target, a format and an output

`ttufx render <file>` SHALL take exactly one target, `--page <number|name>`, `--frame <name|id>`, `--selection-of <ids>` (ids separated by commas) or `--presentation`, and `--out <path>`, with the options `--format png|svg|pdf` (PNG by default), `--scale 1|2|3|4`, `--no-background`, `--app <path>` and `--json`. Any other use SHALL be a usage error (exit 2) that writes nothing and starts no app.

#### Scenario: A render needs one target
- **WHEN** `ttufx render plan.ttufx --out plan.png` is run, and then `ttufx render plan.ttufx --page 1 --presentation --out plan.png`
- **THEN** each exits with 2, the standard error shows the usage of `render`, and no file `plan.png` exists

#### Scenario: A render needs an output
- **WHEN** `ttufx render plan.ttufx --page 1` is run
- **THEN** it exits with 2 and the standard error names `--out`

#### Scenario: An unknown format or scale is a usage error
- **WHEN** `ttufx render plan.ttufx --page 1 --format jpg --out plan.jpg` is run, and then the same with `--format png --scale 5`
- **THEN** each exits with 2 and no output file exists

### Requirement: Render resolves its target in the document before it starts the app

`ttufx render` SHALL read the file as the app opens it and resolve the target before it looks for the app. `--page` SHALL take a whole number from 1 as the position of a page, and any other value as the name of a page. `--frame` SHALL take the id of a frame, else the name of a frame on any page. `--selection-of` SHALL take ids of elements of one page. A file or a target it cannot use SHALL be reported with its code and the names it knows, writing nothing.

#### Scenario: A missing file is reported before the app
- **WHEN** `ttufx render missing.ttufx --page 1 --out out.png --app nowhere --json` is run where no file `missing.ttufx` exists
- **THEN** it exits with 3, the JSON error has the code `unreadableFile` and names `missing.ttufx`, and no file `out.png` exists

#### Scenario: An unknown frame is reported with the frames of the document
- **WHEN** a file whose pages hold the frames "Intro" and "Detail" is rendered with `--frame Outro --app nowhere --json`
- **THEN** it exits with 1, the JSON error has the code `unknownFrame`, its message names "Outro", "Intro" and "Detail", and no output file exists

#### Scenario: An unknown page is reported with the pages of the document
- **WHEN** a file of the two pages "Today" and "Target" is rendered with `--page Later`, and then with `--page 3`, each with `--app nowhere --json`
- **THEN** each exits with 1 with the code `unknownPage` and a message naming "Today" and "Target"

#### Scenario: A frame name held twice is ambiguous
- **WHEN** a file whose two pages each hold a frame named "Intro" is rendered with `--frame Intro --app nowhere --json`
- **THEN** it exits with 1 with the code `ambiguousFrame` and a message holding the ids of both frames

#### Scenario: Unknown or scattered elements are refused
- **WHEN** a file is rendered with `--selection-of` an id that no element has, and then with the ids of two elements on two different pages, each with `--app nowhere --json`
- **THEN** the first exits with 1 with the code `unknownElement` naming the id, and the second with 1 with the code `elementsOnSeveralPages`

#### Scenario: Nothing to draw is refused
- **WHEN** a file whose second page holds only a frame is rendered with `--page 2`, and a file that holds no frame is rendered with `--presentation`, each with `--app nowhere --json`
- **THEN** the first exits with 1 with the code `nothingToExport` and the second with 1 with the code `noSlide`

### Requirement: Render finds the app that draws

`ttufx render` SHALL start the app named by `--app`, else by the environment variable `TTUFX_APP`, else the app the binary ships in (from its folder `bin/` of the resources to the executable of the app), and SHALL report, when none exists, the code `appNotFound` with exit 4 and a message that says how to set `--app` and `TTUFX_APP`. A value that names a checkout of the project (a folder holding `electron/dist/main.js`) SHALL start the Electron of that checkout on its shell.

#### Scenario: No app is found
- **WHEN** a valid page of a valid file is rendered by a `ttufx` that ships in no app, with no `--app` and no `TTUFX_APP`, and with `--json`
- **THEN** it exits with 4, the JSON error has the code `appNotFound`, its message names `--app` and `TTUFX_APP`, and no output file exists

#### Scenario: --app wins over TTUFX_APP
- **WHEN** on Linux or macOS a render is run with `--app` naming a stand-in app that records its call and `TTUFX_APP` naming another one
- **THEN** only the app of `--app` is started, and with no `--app` only the app of `TTUFX_APP` is

#### Scenario: The app beside the binary is found
- **WHEN** the path of the app is derived from the path of a binary at `TimeToUnfix.app/Contents/Resources/bin/ttufx`, at `TimeToUnfix/resources/bin/ttufx.exe` and at `/opt/TimeToUnfix/resources/bin/ttufx`
- **THEN** it is `TimeToUnfix.app/Contents/MacOS/TimeToUnfix`, `TimeToUnfix/TimeToUnfix.exe` and `/opt/TimeToUnfix/TimeToUnfix`

#### Scenario: An app that fails is reported
- **WHEN** on Linux or macOS a render is run with `--app` naming a stand-in app that exits with a status the render mode does not define, and with `--json`
- **THEN** it exits with 4 with the code `appFailed`, and no output file exists

### Requirement: Render draws the target into its output

`ttufx render` SHALL write, at `--out`, what the Export dialog gives for the target with the choices of the run: one file for a page, a frame or a selection in PNG or SVG; one PDF for any target in PDF, the presentation giving one page per slide; and, for the presentation in PNG or SVG, one file per slide in the folder `--out`, named `slide-01`, `slide-02` and on, with the extension of the format. It SHALL print each file written, with the size in pixels of a PNG.

#### Scenario: A page is rendered to a PNG
- **WHEN** a file written by `ttufx` holding a Governance Crew and a Post-it is rendered with `--page 1 --scale 2 --out page.png --json`
- **THEN** it exits with 0, `page.png` begins with the PNG signature, and the JSON names `page.png` with the width and the height of its header

#### Scenario: A page is found by its name
- **WHEN** a file of the pages "Today" with a Crew bar and "Target" with a Post-it is rendered with `--page Target --format svg`
- **THEN** the SVG draws the Post-it and not the Crew bar

#### Scenario: A frame is rendered
- **WHEN** a file whose page holds a frame "Intro" of 1280 by 720 at (0, 0) with a Post-it in it and a Post-it holding "Away" at (3000, 3000) is rendered with `--frame Intro --format svg`
- **THEN** the view box of the SVG is 0 0 1280 720 and the file holds no text "Away"

#### Scenario: The presentation is rendered to a PDF
- **WHEN** a file whose first page holds the frames "A" and "B" and whose second page holds the frame "C" is rendered with `--presentation --format pdf --out deck.pdf`
- **THEN** `deck.pdf` begins with `%PDF-` and holds exactly three pages

#### Scenario: The presentation in PNG gives one image per slide
- **WHEN** the same file is rendered with `--presentation --format png --scale 1 --out slides`, where no folder `slides` exists
- **THEN** the folder `slides` holds exactly `slide-01.png`, `slide-02.png` and `slide-03.png`, each the size of its frame in pixels

#### Scenario: A selection is rendered
- **WHEN** a file whose page holds a Crew bar and a Post-it is rendered with `--selection-of` the id of the Crew bar and `--format svg`
- **THEN** the SVG draws the Crew bar and not the Post-it

### Requirement: Render starts from the choices of the Export dialog

The scale, the Background and the Grid of a render SHALL be those the Export dialog starts with for that document (the choices the document records, else the scale x2, the Background on and the Grid of the grid setting); `--scale` SHALL replace the scale and `--no-background` SHALL turn the Background off. The scale SHALL change only a PNG. A render SHALL NOT record a choice in the file.

#### Scenario: The recorded choices are the defaults
- **WHEN** a file whose document records the scale x4 and the Background off is rendered with `--page 1` and no other option
- **THEN** the PNG is four times the box of the page in pixels and the pixel at its top left corner has the alpha 0, and the file is byte-identical to what it was

#### Scenario: The options replace the defaults
- **WHEN** a file whose document records no export choice is rendered with `--page 1 --scale 3`, and then with `--page 1 --no-background`
- **THEN** the first PNG is three times the box of the page and its top left pixel is `#f2f2f2` and opaque, and the top left pixel of the second has the alpha 0

### Requirement: Render writes its output and nothing else

`ttufx render` SHALL replace a file at `--out`, SHALL create the folder `--out` of a presentation in PNG or SVG when it is missing, SHALL refuse a `--out` whose parent folder does not exist (exit 3, code `unwritableOutput`), SHALL leave the rendered file byte-identical, and SHALL write nothing outside `--out`, so that a failed render leaves no partial output.

#### Scenario: A render replaces its output and touches nothing else
- **WHEN** a file alone in its folder is rendered twice with `--page 1 --out page.png`, the second time with `--scale 1`
- **THEN** the folder holds only the file and `page.png`, `page.png` has the size of the second render, and the file is byte-identical to what it was

#### Scenario: An output in a missing folder is refused
- **WHEN** a valid page is rendered with `--out nowhere/page.png --json` where no folder `nowhere` exists
- **THEN** it exits with 3 with the code `unwritableOutput`, and no folder `nowhere` is created

### Requirement: Render works while the app is open

`ttufx render` SHALL render while windows of the app are open, the rendered file open in one of them included, without reaching the running app: no window of the running app SHALL open, close, change its document or lose its focus, and its recent files SHALL stay as they were.

#### Scenario: A render beside an open window
- **WHEN** the desktop app shows the document of a file in a focused window, and `ttufx render` of that file with `--page 1` is run
- **THEN** it exits with 0 and writes its PNG, and the running app still holds that one window, focused, with its document and its history unchanged, it received no second launch, and its recent files are as they were

### Requirement: The command line issues ids under an author seed

`ttufx apply` SHALL give the editor of its run an author seed (see "New ids carry the author seed of the session" in `board-core`): the one given with the option `--seed <seed>`, or else one it draws for the run, 4 lowercase ASCII letters or digits starting with a letter. A `--seed` that does not follow the rule of a seed SHALL be refused with the exit code of a usage error before the file is read. The seed SHALL NOT be written in the file.

#### Scenario: Apply with a seed prints ids of that seed
- **WHEN** a file written by `ttufx new` receives, by `ttufx apply --seed ab --json`, a command that creates a Base
- **THEN** it exits with 0 and the created id is `base-ab-<n>`

#### Scenario: Two runs without a seed issue ids of their own seeds
- **WHEN** two runs of `ttufx apply` without `--seed` each create a Base in the same file
- **THEN** the file holds two Bases whose ids both have the form `base-<seed>-<n>`, and they differ

#### Scenario: A seed that breaks the rule is refused
- **WHEN** `ttufx apply --seed A-1` is run on a file
- **THEN** it exits with the code of a usage error and the file is byte-identical
