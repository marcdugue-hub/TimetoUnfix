## ADDED Requirements

### Requirement: The background color of a page travels in the file

The system SHALL write the background color of a page (see "Each page has a background color" in `pages`) in `document.json` as an optional member `background` of that page, its color as `#rrggbb` in lower case, written only when the page does not have the default background; and the reference of a background to a document color (see "A background chosen among the document colors follows its slot" in `pages`) as an optional member `backgroundRef` of the page, the number of its slot from 1 to 6, written only when the background holds one. A page with the default background SHALL write neither member, so that a document whose pages all have the default background is written exactly as before this change. The members SHALL be written in the page and never at the top level of `document.json`. The `background` member SHALL hold the color a reader draws, so that a reader that ignores `backgroundRef` draws the same color. The format version SHALL NOT change, the members being additive and optional (see "Content of the file"). Opening the file SHALL give every page back its background color and its reference. Reading SHALL be lenient, with no alert and without refusing the file: a `background` that is not a string of `#` and six hexadecimal digits SHALL read as the default; a hex in upper case SHALL read in lower case; a `background` equal to `#f2f2f2` with no valid reference SHALL read as the default; a `backgroundRef` that is not a whole number from 1 to 6 SHALL be ignored. Then, once and in memory, a reference whose slot is empty, whose page has the default background, or whose page holds a color other than the hex of its slot (without regard to case) SHALL be dropped, the page keeping its color; this SHALL add no undo step and SHALL NOT mark the document modified. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: Save and open keep the backgrounds of the pages
- **WHEN** the user gives the first page the background "Light red", creates a second page, gives it the background of slot 2, which holds `#336699`, creates a third page and gives it Default, saves, and a fresh window opens the file
- **THEN** the new window shows the first page on `#ffe2df`; switching to the second page shows it on `#336699`, the swatch of slot 2 being pressed in its background dialog; and the third page is drawn on `#f2f2f2`

#### Scenario: The background is written in the page
- **WHEN** the user gives the first page the background `#d6edfe` with the hex field and gives a second page the background of slot 2, which holds `#336699`, saves, and reads `document.json`
- **THEN** the first page holds `"background": "#d6edfe"` and no `backgroundRef`, the second page holds `"background": "#336699"` and `"backgroundRef": 2`, and the top level holds no `background`

#### Scenario: The default background writes nothing
- **WHEN** the user gives a page the background `#d6edfe`, then gives it Default, saves, and reads `document.json`
- **THEN** no page holds a `background` or a `backgroundRef` member

#### Scenario: An older file opens with the default background
- **WHEN** a `.ttufx` file whose pages hold no `background` and no `backgroundRef` is opened
- **THEN** every page of the new window is drawn on `#f2f2f2`, the document is not modified, and saving again writes no `background`

#### Scenario: Unreadable backgrounds read as the default
- **WHEN** a file whose first page holds `"background": "blue"`, whose second page holds `"background": 5`, whose third page holds `"background": "#D6EDFE"` and `"backgroundRef": 9`, and whose fourth page holds `"background": "#f2f2f2"`, is opened
- **THEN** the file opens with no alert, the first, second and fourth pages are drawn on `#f2f2f2`, the third on `#d6edfe` with no reference, and the document is not modified

#### Scenario: A background reference that does not match its slot is dropped on open
- **WHEN** a file whose slot 2 holds `#336699` holds a page with `"background": "#aa3300"` and `"backgroundRef": 2`, and a page with `"background": "#d6edfe"` and `"backgroundRef": 5` while slot 5 is empty, is opened and saved again
- **THEN** the pages are drawn on `#aa3300` and `#d6edfe`, the history holds no step, the document is not modified after the open, and the saved `document.json` holds no `backgroundRef`

#### Scenario: A background that references a grey slot is kept
- **WHEN** slot 1 holds `#f2f2f2`, the user gives the current page the background of slot 1, saves, and a fresh window opens the file
- **THEN** the saved page holds `"background": "#f2f2f2"` and `"backgroundRef": 1`, and the opened page keeps its reference: its background dialog shows the swatch of slot 1 pressed

#### Scenario: Saving backgrounds is repeatable
- **WHEN** the clock is fixed and a document of three pages with three different backgrounds, one referencing a slot, is saved twice
- **THEN** the two files are byte for byte identical
