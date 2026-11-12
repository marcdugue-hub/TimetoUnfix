## ADDED Requirements

### Requirement: The Properties dialog sets the frame ratio of the document

The Properties dialog SHALL hold, after the Description field and before its Apply and Cancel buttons, a **Presentation** section: a heading named in the language of the interface ("Presentation" in English, "Présentation" in French, see `i18n`) and a **Frame ratio** selector that offers exactly two choices, **16:9** and **4:3**, in that order, written the same in both languages. The selector SHALL be a control with an accessible name of its own, reachable and operable with the keyboard, and SHALL keep the focus rules of the dialog. When the dialog opens, the selector SHALL show the frame ratio of the document, 16:9 when the document records none. Apply SHALL write the ratio that the selector holds into the document only when it differs from the one it showed at opening, and SHALL then re-fit every frame of every page (see "The frame ratio of the document re-fits every frame" in `frames`); Apply with the selector left as it was SHALL write no ratio, so that a document that records none still records none. Cancel and Escape SHALL write no ratio. Applying a ratio SHALL NOT be an undo step, SHALL put nothing in the history, SHALL mark the document modified as every change of a setting does (see `undo-redo`), and SHALL leave the selection, the armed tool, the camera and every shape but the frames as they were. The section SHALL be shown whatever the page holds, also when it holds no frame.

#### Scenario: The dialog holds a Presentation section with the ratio
- **WHEN** the Properties dialog is open in English
- **THEN** it holds a section named "Presentation", after the Description field, with a Frame ratio selector whose choices are "16:9" and "4:3", in that order, and no other choice

#### Scenario: The selector shows the ratio of the document
- **WHEN** a file whose document records the frame ratio 4:3 is opened and the user presses the Properties button of the new window
- **THEN** the Frame ratio selector shows "4:3"

#### Scenario: A new document shows 16:9
- **WHEN** the board is opened on a new document and the user presses the Properties button
- **THEN** the Frame ratio selector shows "16:9"

#### Scenario: Apply with 4:3 sets the ratio
- **WHEN** a page holds a frame of 1280 by 720, the user chooses "4:3" in the Frame ratio selector and presses Apply
- **THEN** the dialog is closed, the frame is 1280 by 960, and the dialog opens again with "4:3"

#### Scenario: Cancel keeps the ratio
- **WHEN** a page holds a frame of 1280 by 720, the user chooses "4:3" in the Frame ratio selector and presses Cancel
- **THEN** the frame is still 1280 by 720, and the dialog opens again with "16:9"

#### Scenario: A selector left alone records no ratio
- **WHEN** a new document records no ratio, the user types the Title "Plan" in the Properties dialog, presses Apply, saves, and reads `document.json` of the file
- **THEN** the document records no frame ratio

#### Scenario: Applying a ratio is not an undo step
- **WHEN** the user drags a Base, applies the ratio 4:3 in the Properties dialog, and presses undo once
- **THEN** the history held one step before and after the Apply, the undo took the Base back, and the document still records the ratio 4:3

#### Scenario: The ratio selector works with the keyboard
- **WHEN** the focus is on the Frame ratio selector and the user changes its value with the keyboard and presses Apply
- **THEN** the document records the chosen ratio
