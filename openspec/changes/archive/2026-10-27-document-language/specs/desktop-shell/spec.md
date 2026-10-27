# Spec Delta

## REMOVED Requirements

### Requirement: The menu and the page follow the language of the host
**Reason**: The application menu no longer follows the locale of the host alone: it follows the language that the document of the focused window records, and falls back to the locale of the host only for a window whose document records none (see "The menu follows the language of the document of the focused window"). The old name states the behaviour this change replaces.
**Migration**: The requirement is replaced by "The menu follows the language of the document of the focused window", which keeps both of its scenarios unchanged — "A French host gives a French menu and page" and "Another locale gives English" now describe a window whose document records no language — and adds four scenarios: the menu of the window whose document changes its language, the menu of a window opened on a file written in another language, the menu of a window whose document records no language, and the menu of the focused window when two windows show two languages.

## ADDED Requirements

### Requirement: The menu follows the language of the document of the focused window

The page SHALL tell the shell the language that the document of its window records, or nothing when
the document records none, through one function of the host adapter, and the shell SHALL remember it
for the window that asked, as it remembers the title of that document. The application menu SHALL be
written in the language that the document of the focused window records, and in the language of the
host when that window records none, with the two tables of `electron/labels.ts` and the same rule as
the page (`i18n`: French for a French locale, whatever the region, and English otherwise). The shell
SHALL rebuild the menu when the focused window changes and when the document of the focused window
changes its language, so that each window shows the menu of its own document and two windows SHALL
show two menus in turn as the focus moves between them. A call whose argument is neither `null` nor
one of the two codes `fr` and `en`, and a call that does not come from the page of the application,
SHALL be ignored, as every call of the preload is (`electron/ipc.ts`). Rebuilding the menu SHALL open
no window, change no document, add no undo step and read or write no file.

#### Scenario: A French host gives a French menu and page
- **WHEN** the application starts on a host whose locale is French, on a window whose document records no language
- **THEN** the menu entries File, Edit, Open, Save, Save As, Undo, Redo and Duplicate are written in French and the controls of the page are in French

#### Scenario: Another locale gives English
- **WHEN** the application starts on a host whose locale is German, on a window whose document records no language
- **THEN** the menu entries and the controls of the page are in English

#### Scenario: Desktop: the menu follows the language of the document
- **WHEN** in the desktop app on a host whose locale is French the user chooses English with the language control of the window
- **THEN** the menu entries Open, Save, Save As, Undo, Redo and Duplicate are written in English, the page is in English, and no other window is opened

#### Scenario: Desktop: an opened file brings its menu language
- **WHEN** in the desktop app on a host whose locale is French the user opens a file whose document records English, and that new window has the focus
- **THEN** the menu is written in English, and it is written in French again when the first window takes the focus back

#### Scenario: Desktop: the menu of a window without a language is the host's
- **WHEN** in the desktop app on a host whose locale is French a window shows a document that records no language
- **THEN** the menu is written in French, and it is still in French after the user chooses French with the language control and the document records it

#### Scenario: Desktop: two windows show two menus in turn
- **WHEN** in the desktop app a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other
- **THEN** the menu is written in French while the first window has the focus and in English while the second has it, and neither document changes
