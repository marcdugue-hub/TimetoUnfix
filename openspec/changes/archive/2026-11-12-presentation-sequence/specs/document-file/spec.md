## ADDED Requirements

### Requirement: The order of the slides and the transition travel in the file

The system SHALL write the sequence of the slides (see `presentation`) in `document.json` as an optional top-level member `presentation`, the list of the ids of the frames in the order of the sequence, written when the document holds at least one frame and not written when it holds none, so that a document without a frame is written exactly as before this change. The system SHALL write the transition as an optional `transition` member of the settings of `document.json`, the string `"cut"`, only when the transition is cut; a document whose transition is animated SHALL write no `transition`. Opening the file SHALL give back the same sequence and the same transition. A file without `presentation` SHALL open with the default order of the slides (the pages in their order, then the frames of each page in their paint order). A `presentation` that is not a list of strings SHALL read as absent; from a list, the ids that are not the id of a frame of the document and the repeated ids (after their first place) SHALL be dropped, and the frames that the list does not name SHALL be added at its end in the default order; all with no alert and without refusing the file. A file without `transition`, or whose `transition` is not `"cut"`, SHALL open animated, with no alert, and the next save SHALL write no `transition`. Building or cleaning the order at the open SHALL NOT be an undo step and SHALL NOT mark the document modified. The format version SHALL NOT change. Saving SHALL stay repeatable: two saves of the same document at the same time give the same bytes, whatever page is current. The `README.md` of the archive SHALL name the `presentation` member.

#### Scenario: Save and open keep the order of the slides
- **WHEN** the user creates the frames "A" and "B" on the first page and "C" on a second page, reorders the slides to "C", "A", "B" in the panel, saves, and a fresh window opens the file
- **THEN** the panel of the new window lists "C", "A", "B"

#### Scenario: The order is written as a list of frame ids
- **WHEN** the user saves a document whose sequence is "C", "A", "B" and reads `document.json`
- **THEN** its top level holds `presentation`, the list of the ids of the frames "C", "A" and "B" in that order, and no page holds a `presentation` member

#### Scenario: A document without a frame writes no presentation
- **WHEN** the user saves a new document that holds no frame and reads `document.json`
- **THEN** it holds no `presentation` member and its settings hold no `transition` member

#### Scenario: A file without the order opens in the default order
- **WHEN** a `.ttufx` file whose `document.json` holds the frames "A" and "B" on its first page and "C" on its second page, and no `presentation`, is opened
- **THEN** the panel lists "A", "B", "C", the history holds no step and the document is not modified

#### Scenario: An order that names unknown ids is cleaned
- **WHEN** a file whose `presentation` lists the id of the frame "B", an id that names no shape, the id of a Crew bar and the id of "B" again, and whose document holds the frames "A" and "B", is opened
- **THEN** the file opens with no alert, the panel lists "B", "A", and the document is not modified

#### Scenario: The cut transition survives a save and an open
- **WHEN** the user chooses "Cut" in the panel, saves, and a fresh window opens the file
- **THEN** the settings of `document.json` hold `"transition": "cut"`, and the panel of the new window has "Cut" checked

#### Scenario: An unknown transition reads as animated
- **WHEN** a file whose settings hold `"transition": "fade"` is opened and saved again
- **THEN** the file opens with no alert, the panel has "Animated" checked, and the new `document.json` holds no `transition`

#### Scenario: Saving the presentation is repeatable
- **WHEN** the clock is fixed and a document with three slides on two pages and the transition cut is saved once with the first page current and once with the second page current
- **THEN** the two files are byte for byte identical
