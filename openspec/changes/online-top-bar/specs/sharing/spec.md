## MODIFIED Requirements

### Requirement: The Share button opens the Share dialog

The top bar of an online board joined by a signed-in owner SHALL show a Share button, an icon button of the Display group immediately after the Presentation button (see `icon-toolbar`, "The top bar is split into a File group and a Display group"), and none in the File group. The phone bar shows no Share button. When the dialog closes, by its close button or by Escape, the focus SHALL return to the Share button. It SHALL open a dialog named "Share" with the choice of the link, Guest (can edit) or Reader (view only), one checkbox per page of the document, a Copy link button and a New link button. A page of a guest or a reader, and a local document, SHALL show no Share button.

#### Scenario: The owner opens the Share dialog
- **GIVEN** a signed-in owner on its board "a" of the pages "Today" and "Target", showing "Target", and no link yet
- **WHEN** it presses the Share button
- **THEN** the dialog "Share" opens with Guest chosen, the checkboxes "Today" unticked and "Target" ticked, and the buttons Copy link and New link

#### Scenario: A guest sees no Share button
- **GIVEN** a signed-in owner on its board "a", and a guest who joined "a" with its link
- **WHEN** the guest page shows the board
- **THEN** it has no Share button

#### Scenario: A local document has no Share button
- **WHEN** the page is opened without an online address
- **THEN** it has no Share button

#### Scenario: The Share button sits in the Display group after Presentation
- **GIVEN** a signed-in owner on its online board in English
- **WHEN** the board has joined
- **THEN** the button named "Share" is in the Display group, immediately right of the Presentation button, it shows no visible text, and the File group holds no button named "Share"

#### Scenario: The focus returns to the Share button when the dialog closes
- **GIVEN** a signed-in owner on its online board, the Share dialog opened from the Share button
- **WHEN** it presses Escape
- **THEN** the dialog "Share" is closed and the focus is on the Share button of the Display group
