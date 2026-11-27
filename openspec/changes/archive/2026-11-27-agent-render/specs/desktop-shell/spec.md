# Spec Delta

## ADDED Requirements

### Requirement: The render mode is a hidden instance of its own

The app started with `--render=<request>` SHALL run as an instance of its own: it SHALL NOT take or ask for the single-instance lock, SHALL use a temporary profile folder that it removes before it exits, SHALL build no application menu, read or write no recent file, open no window for a launch argument, and show no window, no Dock icon and no taskbar entry. Every other launch SHALL behave as before.

#### Scenario: The render window is never shown
- **WHEN** the options of the window of the render mode and the activation of the render mode on macOS are read
- **THEN** the window is created hidden, kept out of the taskbar and not focusable, its page paints while hidden and is not throttled, and on macOS the application takes no Dock icon and no menu bar

#### Scenario: Desktop: a render does not reach the running instance
- **WHEN** the desktop app runs with one window, and the app is started again with a valid render request
- **THEN** the render exits with 0 and writes its output, the running app received no second launch, and it still holds one window with its document

#### Scenario: Desktop: the temporary profile of a render is removed
- **WHEN** a valid render is run with a temporary folder of its own as the temporary folder of the system
- **THEN** it exits with 0 and that folder holds nothing afterwards

### Requirement: The render mode loads only its document and writes only its output

The render mode SHALL read the one document its request names, SHALL load the page from the application protocol and nothing from the network or a file (a request of its page for another address SHALL be canceled), SHALL hand the page no path, and SHALL write the files the page built at the output of the request only: one file written as a Save writes, or the files of the slides in the output folder, or the PDF printed as a PDF export prints it.

#### Scenario: The render mode cancels every other request
- **WHEN** the rule of the render mode is asked about an address of the application protocol, a `blob:` and a `data:` address, and about an `https:`, an `http:`, a `file:` and a `ws:` address
- **THEN** it lets the first three through and cancels the four others

#### Scenario: The job of a render carries no path
- **WHEN** the page of a render window reads the job and the document the shell gave it
- **THEN** none of their values holds the path or the folder of the document or of the output

#### Scenario: A malformed render request is refused
- **WHEN** the app is started with a render request that is not base64, that is not JSON, that has no output, a relative path, an unknown format, a scale of 5 or an unknown kind of target
- **THEN** the request is refused before any window, with the status of a malformed request, and no file is written

### Requirement: The render mode ends with a documented status

The render mode SHALL exit with 0 once every file is written, and otherwise with one status per cause, which `ttufx` maps to its exit codes: 64 a malformed request, 65 a document that cannot be read or opened, 66 a target that the document does not hold, 67 a PNG over the size limits, 68 nothing to export, 69 an output that cannot be written, 70 a render that failed or passed its time limit of 120 seconds.

#### Scenario: Each cause has its status
- **WHEN** the status of the render mode is asked for success and for each cause, and `ttufx` maps each status
- **THEN** the statuses are 0, 64, 65, 66, 67, 68, 69 and 70 in that order, and `ttufx` maps them to 0, 4, 3, 1, 1, 1, 3 and 4, and any other status to 4

#### Scenario: Desktop: a PNG too large is reported
- **WHEN** a file whose page has an export box of 5 000 by 3 000 document units is rendered with `--page 1 --scale 4 --json`
- **THEN** it exits with 1 with the code `tooLarge`, and no output file exists

### Requirement: The host adapter carries the job and the result of a render

The host adapter SHALL give the page two functions: one that answers the render job of its window (the target by ids, the format, the scale and Background the run sets), `null` outside a render window and in the web build; and one that hands the shell the files built, the pages of a PDF, or a failure code. The shell SHALL ignore a result from a window that is not a render window, or that breaks the limits of the export functions.

#### Scenario: A normal window has no render job
- **WHEN** the page of a window of the desktop app, and the page of the web build, ask for their render job
- **THEN** each answer is `null`

#### Scenario: The preload exposes the render functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the two render functions among the functions of the host adapter, and nothing else beyond them, and the object is frozen

#### Scenario: A result outside a render window is ignored
- **WHEN** the page of a normal window hands the shell a render result with one PNG file
- **THEN** no file is written and the window is unchanged
