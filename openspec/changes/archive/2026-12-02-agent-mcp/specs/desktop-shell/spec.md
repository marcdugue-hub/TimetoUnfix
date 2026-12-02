# Spec Delta

## MODIFIED Requirements

### Requirement: The page is isolated from the system

The system SHALL run the page without access to Node.js, with context isolation and the renderer sandbox on, and SHALL expose to the page only a small named set of functions through the preload: those of the host adapter (`document-file`) and nothing else. The page SHALL NOT be able to navigate away from the application protocol, open other windows, or obtain a permission such as the camera, the microphone or the location. The page SHALL NOT be able to learn or choose a path of the file system: a file it receives carries a name, bytes and an opaque reference that only the shell understands, and the shell decides where a file is read or written, from the dialogs the user answers. There are two exceptions, both only shown to the user: the answer of the install of the agent skill (see "The host adapter installs the agent skill") carries the path of the folder the shell wrote, and the state of the live mode (see "The host adapter carries the live mode") carries the configuration of `agent-mcp`, which holds the path of `ttufx` and of the socket; the page still cannot choose a path. The shell SHALL ignore a call that does not come from its own page, or whose arguments are not of the expected kind and size.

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

### Requirement: The host adapter carries the live mode

The host adapter SHALL give the page, in the desktop app only, the functions of the live mode of `agent-mcp`: read its state (the preference, the token and the configuration when it is on, the client names of the open sessions), turn it on or off, regenerate the token, copy the token or the configuration to the clipboard of the system, disconnect every agent, follow the changes of its state, and receive the requests of the agents for its window and answer each one. The shell SHALL hold the preference, the token, the socket and the sessions; the page SHALL only show the state, ask for changes and answer the requests of its own window. The shell SHALL refuse a call whose arguments are not of the expected kind, and ignore an answer to a request it did not send to that window.

#### Scenario: The preload exposes the live mode functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the functions of the live mode among the functions of the host adapter, and nothing else beyond them, and the object is frozen

#### Scenario: The web build has no live mode
- **WHEN** the host adapter of the web build is read
- **THEN** it has none of the functions of the live mode

#### Scenario: A malformed live mode call is refused
- **WHEN** the page turns the live mode on with a value that is not a boolean, or asks to copy something other than the token or the configuration
- **THEN** each call fails, the preference is unchanged and the clipboard is unchanged

#### Scenario: The sender of a live mode call is checked
- **WHEN** a frame that is not the page of the application asks to turn the live mode on
- **THEN** the call is ignored and the live mode stays off

#### Scenario: An answer to no request is ignored
- **WHEN** the page of a window answers a request id the shell never sent to it
- **THEN** the answer is dropped and no agent receives it
