# Spec Delta

## MODIFIED Requirements

### Requirement: The page is isolated from the system

The system SHALL run the page without access to Node.js, with context isolation and the renderer sandbox on, and SHALL expose to the page only a small named set of functions through the preload: those of the host adapter (`document-file`) and nothing else. The page SHALL NOT be able to navigate away from the application protocol, open other windows, or obtain a permission such as the camera, the microphone or the location. The page SHALL NOT be able to learn or choose a path of the file system: a file it receives carries a name, bytes and an opaque reference that only the shell understands, and the shell decides where a file is read or written, from the dialogs the user answers. The one exception is the install of the agent skill (see "The host adapter installs the agent skill"): its answer carries the path of the folder the shell wrote, which the page only shows to the user; the page still cannot choose a path. The shell SHALL ignore a call that does not come from its own page, or whose arguments are not of the expected kind and size.

#### Scenario: The page has no Node.js
- **WHEN** the page reads `require`, `process` and `module`
- **THEN** none is defined

#### Scenario: The preload exposes only its named API
- **WHEN** the page lists what the preload exposed
- **THEN** it finds exactly the documented functions (the host adapter's) and nothing else, and the object is frozen

#### Scenario: The window cannot leave the application
- **WHEN** the page tries to navigate to a web address, or to open a new window
- **THEN** nothing happens: the window still shows the editor and no other window exists

#### Scenario: The page never receives a path
- **WHEN** the user opens a file through the native dialog and saves it in place, and the page reads every value it was given
- **THEN** none contains the path or the folder of the file: the name is the file name alone, and the reference is not a path

#### Scenario: A malformed call is ignored
- **WHEN** the page calls a preload function with arguments of the wrong kind (bytes that are not bytes, an unknown save mode, an address that is not a string, bytes over the size limit)
- **THEN** the call fails or does nothing, no dialog is shown and no file is written

## ADDED Requirements

### Requirement: The host adapter installs the agent skill

The host adapter SHALL give the page, in the desktop app only, one function that installs the skill of `agent-skill` at one of two destinations, Claude Code or a folder; the page sends nothing else. The shell SHALL choose the folder, ask before replacing, copy, and answer the path written, nothing when the user canceled, or a failure.

#### Scenario: The preload exposes the install function
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the function that installs the skill among the functions of the host adapter, and nothing else beyond them, and the object is frozen

#### Scenario: The web build has no install function
- **WHEN** the host adapter of the web build is read
- **THEN** it has no function that installs the skill

#### Scenario: A malformed install is refused
- **WHEN** the page calls the install function with no destination, with a destination other than Claude Code and a folder, or with a destination and a path
- **THEN** each call fails, no folder chooser and no question is shown, and nothing is written

#### Scenario: The sender of an install is checked
- **WHEN** a frame that is not the page of the application calls the install function
- **THEN** the call is ignored, no folder chooser is shown and nothing is written

#### Scenario: Desktop: the folder chooser of the install
- **WHEN** in the desktop app the user chooses "Copy to a folder…" in the Agent skill dialog, in a window whose document records no language, and then in one whose document records French
- **THEN** the folder chooser was shown each time attached to the window, choosing one folder and allowing a new one, with the title "Copy the agent skill" and the button "Copy", then "Copier le skill pour agent" and "Copier"

#### Scenario: Desktop: the replacement question
- **WHEN** in the desktop app the destination already holds a folder `timetounfix` and the user installs the skill there
- **THEN** a native question attached to the window says "Replace the agent skill?", names the path of that folder in its detail, offers "Replace" and "Cancel", and Cancel is its default answer and its cancel answer

#### Scenario: Desktop: an install is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx` and the user copies the skill to a folder
- **THEN** the window is still named `plan.ttufx`, its title shows no dot, and the recent files are as they were
