## ADDED Requirements

### Requirement: The tool set of a page travels in the file

The system SHALL write the tool set of a page (see "Each page has a tool set of four families in two columns" in `pages`) in `document.json` as an optional member `hiddenTools` of that page, an object with an optional member `owner` and an optional member `participants`, each a list of the names of the families hidden in that column — `unfix`, `common`, `diagram`, `presentation` — in that order, each name at most once. A column that hides no family SHALL NOT be written, and a page that hides no family in either column SHALL write no `hiddenTools` member, so that a document whose pages offer every family is written exactly as before this change. The member SHALL be written in the page and never at the top level of `document.json`. The format version SHALL NOT change, the member being additive and optional (see "Content of the file"). Opening the file SHALL give every page back both columns of its tool set. Reading SHALL be lenient, with no alert and without refusing the file: a `hiddenTools` that is not an object, and a column that is not a list, SHALL read as hiding nothing; a name that is not one of the four, or not a string, SHALL be ignored; a name given twice SHALL count once. A page that holds no `hiddenTools` SHALL offer every family in both columns. Opening SHALL add no undo step and SHALL NOT mark the document modified. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes. A build from before this change, which does not know the member, opens such a file with every family shown on every page and drops the tool sets at its next save: a documented loss of a visibility preference, never of an element, accepted with no format version change as for the other optional members.

#### Scenario: Save and open keep the tool sets of the pages
- **WHEN** the user hides the Diagram family in the Owner column of the first page and the unFIX and Common families in the Participants column of a second page, saves, and a fresh window opens the file
- **THEN** the new window shows the first page with no Shapes group in the palette, its Tools dialog showing the Diagram switch of the Owner column off and the seven others on, and the Tools dialog of the second page shows the unFIX and Common switches of the Participants column off and the six others on

#### Scenario: The tool set is written in the page
- **WHEN** the user hides the Presentation and Diagram families in the Owner column of the first page and the Common family in its Participants column, saves, and reads `document.json`
- **THEN** the first page holds `"hiddenTools": {"owner": ["diagram", "presentation"], "participants": ["common"]}`, and the top level holds no `hiddenTools`

#### Scenario: A page that offers every family writes nothing
- **WHEN** the user hides the Diagram family in the Owner column of a page, shows it again, saves, and reads `document.json`
- **THEN** no page holds a `hiddenTools` member

#### Scenario: An older file opens with every family
- **WHEN** a `.ttufx` file whose pages hold no `hiddenTools` is opened
- **THEN** the palette of the new window shows its seven groups and three buttons on every page, the document is not modified, and saving again writes no `hiddenTools`

#### Scenario: An unreadable tool set reads leniently
- **WHEN** a file whose first page holds `"hiddenTools": "all"`, whose second page holds `"hiddenTools": {"owner": ["diagram", "laser", 3, "diagram"], "participants": "unfix"}`, is opened
- **THEN** the file opens with no alert, the first page offers every family in both columns, the second page hides the Diagram family only in its Owner column and nothing in its Participants column, and the document is not modified

#### Scenario: Saving tool sets is repeatable
- **WHEN** the clock is fixed and a document of two pages with two different tool sets is saved twice
- **THEN** the two files are byte for byte identical
