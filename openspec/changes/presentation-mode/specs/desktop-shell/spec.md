## MODIFIED Requirements

### Requirement: A menu command with no key reaches the page through a typed command channel

The system SHALL carry a menu command that has no key to the page of the focused window through one channel from the shell to the page, and the channel SHALL be typed and closed: a command SHALL be one of a short list of names, each with an argument of a fixed kind, and the list holds three commands today: **set the language**, whose argument is one of the two codes `fr` and `en`, **step the page**, whose argument is one of the two directions `previous` and `next` (see "The View menu changes the page"), and **present**, whose argument is one of the two starts `first` and `here` (see "The View menu starts the presentation"). The commands that have a key (undo, redo, duplicate, group, ungroup, select all, save, save as, open, export, help) SHALL keep reaching the page as key presses and SHALL NOT use the channel (decision 0017). The two page entries and the entry Present are the exceptions the owner chose: their keys, Page Up, Page Down and the presentation shortcut, belong to the page when it has the focus, but the entries of the menu SHALL use the channel, so that they act on the window whatever has the focus in it, an open text included. The shell SHALL build a command from the item of the menu that was chosen and from nothing the page sent, SHALL send it to the focused window only, and SHALL send nothing when no window exists. The page SHALL receive commands through one function of the host adapter (`document-file`), so that the preload still exposes exactly the functions of the host adapter and nothing else, frozen (see "The page is isolated from the system"); the page SHALL check every command it receives, name and argument, before acting, and SHALL ignore a command whose name is not in the list, whose argument is not of the expected kind, or that carries a field the list does not give it, without changing the document, the history or the interface, and without a message. While a presentation runs, the page SHALL ignore every command of the channel. A command SHALL carry no path, no file, no bytes and no free text, so the page still never learns a path. In the web build, which has no menu, the channel SHALL never deliver a command. A command SHALL act through the same gateway method as the control it replaces and SHALL add no input to the editor that the Properties dialog, the page list or the Presentation panel does not also use.

#### Scenario: A valid command is applied
- **WHEN** the shell sends the set-language command with `fr` to a window whose document records English
- **THEN** the document of the window records `fr` and its interface is in French

#### Scenario: A valid step-page command is applied
- **WHEN** the shell sends the step-page command with `next` to a window whose document holds two pages, the first current
- **THEN** the second page is current in that window, and the history holds no new step

#### Scenario: A valid present command is applied
- **WHEN** the shell sends the present command with `first` to a window whose document holds a frame
- **THEN** the presentation runs in that window and shows the first slide, and the history holds no new step

#### Scenario: An unknown command is ignored
- **WHEN** the page receives a command named `reload`, or a set-language command whose argument is `de`, a number or nothing, or a step-page command whose argument is `up`, a number or nothing, or a present command whose argument is `last`, a number or nothing, or a command of any of these names that carries an extra field
- **THEN** the document, the current page, the history and the interface of the window are unchanged, no presentation runs, and no message is shown

#### Scenario: The channel is silent during a presentation
- **WHEN** a presentation runs in a window and the shell sends it the set-language command with `fr` and the step-page command with `next`
- **THEN** the presentation still shows the same slide, and after Escape the document still records its language and the current page is the one before the presentation

#### Scenario: The channel reaches the focused window only
- **WHEN** two windows are open, the second has the focus, and the user chooses a language in the menu
- **THEN** only the second window receives the command and changes its language

#### Scenario: The preload still exposes only the host adapter
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds exactly the functions of the host adapter, including the one that receives commands, nothing else, and the object is frozen

#### Scenario: A command carries no path
- **WHEN** the user chooses a language and then Next page in the menu, and the page reads every value that the channel gave it
- **THEN** each value is a command name with a language code or a direction, and none contains a path, a folder, bytes or free text

#### Scenario: The commands with a key still press it
- **WHEN** the user chooses Undo in the Edit menu
- **THEN** the page receives the key press of the shortcut and receives no command through the channel

#### Scenario: The web build receives no command
- **WHEN** the board is opened in the web build
- **THEN** the host adapter never delivers a command, the language changes only through the Properties dialog, and the page changes only through the page list and the keys

## ADDED Requirements

### Requirement: The View menu starts the presentation

The system SHALL give the View menu of the desktop app two entries after the page entries and a separator: **Present** and **Present from here**, written "Présenter" and "Présenter à partir d'ici" in French, with the same rule of language as the rest of the menu. Present SHALL show the accelerator of the presentation shortcut, `CmdOrCtrl+Enter`, and SHALL NOT register it, so that the key goes to the page, whose own handler applies it, and a key never runs twice; Present from here SHALL show no accelerator. Choosing an entry SHALL send the present command, `first` for Present and `here` for Present from here, through the command channel (see "A menu command with no key reaches the page through a typed command channel") to the window it was chosen in, else to the focused window, and to that window only; the page SHALL then start the presentation as `presentation` defines ("The presentation starts from the panel, the keyboard and the menu"). An entry chosen while a modal dialog of the page is open, while a presentation runs, or when the document holds no frame SHALL change nothing. Choosing an entry SHALL NOT be an undo step, SHALL NOT mark the document as changed and SHALL open no window. When the application has no window, which macOS allows, the two entries SHALL be disabled.

#### Scenario: The View menu shows the presentation entries
- **WHEN** the application menu is read
- **THEN** the View menu holds, after Previous page, Next page and a separator, the entries Present and Present from here, in that order; Present shows `CmdOrCtrl+Enter` and does not register it, and Present from here shows no accelerator

#### Scenario: The French View menu names the presentation entries
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the two entries are written "Présenter" and "Présenter à partir d'ici"

#### Scenario: Desktop: Present from the View menu
- **WHEN** in the desktop app a window holds the frames "A" and "B", the frame "B" is selected, and the user chooses Present from here in the View menu, presses Escape, and chooses Present
- **THEN** the presentation shows "B" after Present from here, the board is shown again after Escape, and the presentation shows "A" after Present, and the history holds no new step

#### Scenario: Desktop: a presentation entry ends an open text
- **WHEN** in the desktop app a window holds a frame and a post-it open for editing with the text "Plan", and the user chooses Present in the View menu
- **THEN** the presentation runs, and after Escape no shape is open for editing and the post-it holds "Plan"

#### Scenario: Desktop: a presentation entry under a modal dialog changes nothing
- **WHEN** in the desktop app the Help dialog is open on a document that holds a frame and the user chooses Present in the View menu
- **THEN** no presentation runs and the dialog is still open

#### Scenario: macOS: the presentation entries are disabled with no window
- **WHEN** in the desktop app on a macOS host the last window is closed and the View menu is read
- **THEN** Present and Present from here are disabled

### Requirement: The window goes full screen for a presentation

The system SHALL let the page of a window ask its host to put that window full screen and to take it out of full screen, through one function of the host adapter whose argument is a boolean and which answers whether the window was full screen before the call, and SHALL tell the page through one other function of the host adapter, a listener, when the window leaves full screen, whatever made it leave. The desktop shell SHALL put the window that asked, and only that window, full screen or out of it, and SHALL ignore a call whose argument is not a boolean or that does not come from the page of the application. The web build SHALL ask the browser to put the page full screen and to leave it, SHALL answer whether the page was full screen before, and SHALL tolerate a refusal of the browser: the call then resolves, with no error and no message. The page SHALL ask for full screen when a presentation starts and SHALL ask to leave it when the presentation ends, unless the window was already full screen when it started; a window that leaves full screen while a presentation runs SHALL end that presentation (see `presentation`, "Escape ends the presentation and gives the session back"). Full screen SHALL change neither the document, nor the history, nor the title of the window, nor the menu.

#### Scenario: Presenting asks the host for full screen and Escape gives it back
- **WHEN** with a host that records its calls the user starts the presentation and presses Escape
- **THEN** the host was asked for full screen once when the presentation started and asked to leave it once when it ended

#### Scenario: A window already full screen stays full screen
- **WHEN** with a host that answers that the window was already full screen the user starts the presentation and presses Escape
- **THEN** the host was asked for full screen once and was never asked to leave it

#### Scenario: The host tells the page that the window left full screen
- **WHEN** a presentation runs and the host tells the page that the window left full screen
- **THEN** the presentation no longer runs, the interface is shown again, and the host is not asked to leave full screen again

#### Scenario: A refused full screen resolves
- **WHEN** in the web build the browser refuses to put the page full screen and the page asks for full screen
- **THEN** the call resolves with no error, answers that the page was not full screen, and no message is shown

#### Scenario: Desktop: the window goes full screen and back
- **WHEN** in the desktop app a window holds a frame, the user starts the presentation and then presses Escape
- **THEN** the window is full screen while the presentation runs and is no longer full screen after Escape, and no other window changed

#### Scenario: A malformed full screen call is ignored
- **WHEN** the page calls the full screen function of the preload with a string or a number
- **THEN** the window does not change and no error reaches the shell

#### Scenario: The preload exposes the full screen functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the full screen function and the full screen listener among the functions of the host adapter, and nothing else beyond them
