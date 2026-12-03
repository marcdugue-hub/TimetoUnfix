## MODIFIED Requirements

### Requirement: Locking and unlocking are undo steps

The system SHALL record one undo step for each lock and each unlock of the selection (see `shape-lock`), whether it comes from the lock button of a formatting bar, the lock bar, the context menu or the shortcut, whatever the number of elements it changed, and SHALL hand the page its patch: one `put` of each element it changed, with its lock (see "Undo and redo give a patch"). Undo SHALL give each element the lock it had before, and redo the lock it had after, without changing any other field, the selection or the paint order; the bars shown SHALL follow the lock the undo or the redo gives (the lock bar for a locked selection, the formatting bar otherwise). A lock command that would change no element SHALL add no step and SHALL NOT clear the redo stack. Undo and redo of the steps recorded before a lock SHALL NOT be stopped by it: the history is the user's own, and undoing back past the lock step unlocks the element before taking back the earlier steps.

#### Scenario: Undo unlocks and redo locks again
- **WHEN** the user selects a Post-it, presses Cmd/Ctrl+Shift+L, then Cmd/Ctrl+Z
- **THEN** the Post-it is unlocked and can be dragged, and Cmd/Ctrl+Shift+Z locks it again

#### Scenario: Locking a selection of three elements is one step
- **WHEN** the user selects a Post-it, a free text and a Base, presses Cmd/Ctrl+Shift+L and presses Cmd/Ctrl+Z once
- **THEN** none of the three is locked

#### Scenario: Undo goes back past a lock
- **WHEN** the user drags a Post-it by 100 pixels, locks it, and presses Cmd/Ctrl+Z twice
- **THEN** the Post-it is unlocked and back at its place from before the drag

#### Scenario: The lock step gives a patch with the field
- **GIVEN** two pages of the app open on the same board holding one Post-it, the patches of each handed to the other through the test hook
- **WHEN** the user of the first page selects the Post-it and presses Cmd/Ctrl+Shift+L
- **THEN** the patch of the step puts the Post-it with its lock, and the second page draws a padlock on it

#### Scenario: A lock from a bar of each family is undone and redone
- **WHEN** for each family of bars in turn — the Base toolbar, the shape toolbar of a Crew, the Post-it toolbar, the connector style bar, the frame toolbar, the star toolbar, and the lock bar of an image — the user selects its element, presses the Lock button, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** each press of Lock is one step: after the undo the element is unlocked and its bar is shown with the Lock button, after the redo it is locked again and the lock bar holds the Unlock button

#### Scenario: An unlock from the lock bar is undone and redone
- **WHEN** a locked Post-it is selected, the user presses the Unlock button of the lock bar, then Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** after the undo the Post-it is locked and the lock bar holds the Unlock button, and after the redo it is unlocked and the Post-it toolbar is shown
