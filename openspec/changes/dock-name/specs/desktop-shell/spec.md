# Spec Delta

## MODIFIED Requirements

### Requirement: The application is called TimeToUnfix

The system SHALL call the product **TimeToUnfix**, written that way (one word), wherever the shell
shows its name: the title of a window that has no document title and no file (see "The document
title reaches the window title"), the first menu of the application menu on macOS and its About,
Hide and Quit entries, and the name that the application reports (`app.name`). The shell SHALL
set that name with `app.setName` before the application is ready, in the packaged app and in the
unpackaged one, and the menu SHALL be built from the name the application reports, so that the
words of the menu never disagree with it. On macOS the application, which outlives its windows
(see "The application outlives its windows on macOS"), SHALL be called TimeToUnfix in the Dock, in
the menu bar, in the application switcher and in Activity Monitor, with a window open and with
none, in the packaged app and in the development launch (`npm run dev:desktop`, and the desktop
smoke `npm run test:desktop`). macOS takes these names from two places: the menu bar and the
application switcher show the name LaunchServices registers for the bundle (its bundle name),
and the Dock labels a running application by the file name of the bundle it was started from.
The development launch SHALL get both from a step that names the Electron bundle in
`node_modules`: it patches the bundle name of that bundle, and it gives the bundle a second path
whose last component is `TimeToUnfix.app`, leaving the files of the Electron package themselves
(the bundle `Electron.app` and the file that tells the package where its executable is) as they
are. The development launch and the desktop smoke SHALL start Electron through that second path
on macOS, and SHALL start Electron as the Electron package gives it when that path does not exist
and on any other system. The step is idempotent (a second run changes nothing), does nothing on a
system other than macOS, tolerates the absence of the Electron binary (it downloads it when it
can, and otherwise leaves the launch as it was and says so, without failing), and leaves no file
under version control changed. The name of the application SHALL NOT change the name of the
document (`.ttufx`), the application protocol (`app://`) or the application id. The word "unFIX"
SHALL stay in every place where it names the organization model.

#### Scenario: The application reports its name
- **WHEN** the desktop app starts
- **THEN** the application reports the name `TimeToUnfix`, in the unpackaged launch of the desktop smoke as in the packaged app

#### Scenario: A window without a document is named after the product
- **WHEN** in the desktop app a window shows a new document that has no title and no file
- **THEN** the title of that window is `TimeToUnfix`, and the title of the page of the web build is `TimeToUnfix` as well

#### Scenario: The menu carries the name the application reports
- **WHEN** the desktop app, whose `app.name` is replaced by `TimeToUnfix` for the check, builds its application menu for macOS
- **THEN** the first menu is labeled `TimeToUnfix`, its About entry is labeled `About TimeToUnfix`, and no label of the menu holds another product name

#### Scenario: macOS: the first menu of the running application is TimeToUnfix
- **WHEN** in the desktop app on macOS the application menu is read, with a window open and then with the last window closed
- **THEN** the first menu is labeled `TimeToUnfix` both times

#### Scenario: macOS: the system names the development launch TimeToUnfix
- **WHEN** the desktop app is started on macOS from the development launch, in a graphical login session (the only kind of session in which the system registers a running application and reports its name; outside one there is no name to read, and the check is reported as skipped with that reason, never as passed)
- **THEN** the name that the system reports for the running application (the name of its bundle as LaunchServices knows it, the one the menu bar and the application switcher show) is `TimeToUnfix`, and not `Electron`, whatever the format in which the system tool of the running macOS version writes it

#### Scenario: macOS: the development launch starts from a bundle named TimeToUnfix
- **WHEN** the desktop app is started on macOS from the development launch, in a graphical login session (outside one the check is reported as skipped with the same reason as above, never as passed)
- **THEN** the bundle path that the system reports for the running application ends with `/TimeToUnfix.app`, and not with `/Electron.app`

#### Scenario: macOS: the Dock names the development launch TimeToUnfix
- **WHEN** the desktop app is started on macOS from the development launch, with the OS-level checks enabled (`TTUFX_OS_KEYS=1`, the terminal holding the Accessibility permission; otherwise the check is reported as skipped with that reason), and the labels of the Dock tiles are read before the start and while the app runs
- **THEN** while the app runs the Dock holds one more tile labeled `TimeToUnfix` than before the start, and no more tiles labeled `Electron` than before the start

#### Scenario: The naming step changes only the name and can be repeated
- **WHEN** the naming step runs twice on the information file of a macOS Electron bundle, and on a folder with no Electron binary
- **THEN** after the first run the display name and the bundle name of the file are `TimeToUnfix` and every other entry is as it was, the second run leaves the file byte for byte as the first run left it, and on the folder with no binary it ends without an error and without creating a file

#### Scenario: The naming step gives the development bundle a path named TimeToUnfix
- **WHEN** the naming step runs twice on macOS on a repository whose Electron package holds the bundle `Electron.app`
- **THEN** after the first run `TimeToUnfix.app` exists beside `Electron.app` and leads to it through a relative link, `Electron.app` is still a folder and the file that tells the Electron package where its executable is reads as before, and the second run reports no change and leaves the link as the first run left it

#### Scenario: The development launch starts through the named bundle
- **WHEN** the executable of the development launch is chosen on macOS with the path `TimeToUnfix.app` present, on macOS without it, and on Windows and on Linux
- **THEN** on macOS with the path it is the Electron executable inside `TimeToUnfix.app`, and in the other cases it is the executable the Electron package gives, and the launch passes it the application folder and the arguments it was given, in that order

#### Scenario: The naming step touches nothing off macOS
- **WHEN** the naming step runs on Windows or on Linux
- **THEN** it ends without an error, changes no file and creates no `TimeToUnfix.app`
