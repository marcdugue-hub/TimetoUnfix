# Spec Delta

## MODIFIED Requirements

### Requirement: The command line offers its subcommands and its help

The system SHALL ship a command-line tool `ttufx` with the subcommands `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render` and `version`, in English. `ttufx help`, `ttufx --help` and `--help` after a subcommand SHALL print its usage and exit with 0. An unknown subcommand, an unknown option or a missing argument SHALL print the usage on the standard error and exit with 2, touching no file.

#### Scenario: The help lists the subcommands and the exit codes
- **WHEN** `ttufx --help` is run
- **THEN** it exits with 0 and prints each of the eight subcommands, the exit codes 0, 1, 2, 3 and 4 with their meaning, and a note saying that a file open in the app may be written and that the app does not see the change until the file is opened again

#### Scenario: An unknown subcommand is a usage error
- **WHEN** `ttufx explode plan.ttufx` is run
- **THEN** it exits with 2, the standard error names the subcommands, and no file is created

#### Scenario: A missing file argument is a usage error
- **WHEN** `ttufx describe` is run with no file
- **THEN** it exits with 2 and the standard error shows the usage of `describe`

### Requirement: The command line has documented exit codes and a JSON output

Every run SHALL exit with 0 when it succeeded, 1 when a command or the commands could not be applied or the target of a render cannot be drawn, 2 for a usage error, 3 for a file that cannot be read, decoded or written, and 4 when the app that renders could not be found, could not be started or failed to render. Every subcommand SHALL accept `--json`, and SHALL then print exactly one JSON value on the standard output, an error included; without it, the output SHALL be text for a reader and errors SHALL go to the standard error.

#### Scenario: Every JSON output parses
- **WHEN** `new`, `apply`, `describe`, `kinds`, `schema`, `validate` and `version` are each run with `--json` on a file written by `ttufx new`
- **THEN** each exits with 0 and its standard output parses as one JSON value

#### Scenario: A missing file is a file error
- **WHEN** `ttufx apply missing.ttufx commands.json --json` is run where no file `missing.ttufx` exists
- **THEN** it exits with 3, the output is a JSON error naming the file, and no file `missing.ttufx` is created

## ADDED Requirements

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
