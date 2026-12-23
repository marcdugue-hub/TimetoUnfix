## ADDED Requirements

### Requirement: Inserting a template page

The system SHALL offer an operation that appends, at the end of the page list, a page made of a template's page (spec `document-file`, "A page exported as a template is a self-contained one-page file"): its name, background, tool set, shapes in paint order, groups and connectors at their places, every shape, group and the page under ids issued in the form of the author seed, parents, groups and connector ends pointing to the new ids, the images under their asset ids. Frames and the slide sequence of the template SHALL be left out; the sequence of slides of the board SHALL NOT change. The new page becomes current with nothing selected, framed on the origin at 100 %. It SHALL be one undo step, travel as one operation holding the whole page (see "Page operations travel as patch operations"), and do nothing while a gesture is in progress or a shape is open for editing.

#### Scenario: An inserted page is appended under new ids
- **GIVEN** a session with the author seed `ab` on a document of the page "Today", and a template whose page "Teams" holds a Base `base-1`, a Crew bar `crew-2` inside it, a group `group-3` of two Post-its and a connector between the two Post-its
- **WHEN** the template is inserted twice
- **THEN** the document holds "Today", "Teams" and "Teams", the last current with nothing selected; each inserted page holds a Base, a Crew bar that is its member, two Post-its in a group and a connector attached to both, the page id starting with `page-ab-`, the Base id with `base-ab-` and the group id with `group-ab-`, and no id is shared between the two inserted pages or with the template

#### Scenario: Frames of a template are left out and the slides of the board stay
- **GIVEN** a document whose page "Today" holds a frame "A" with the sequence of slides "A", and a template whose page holds a frame "Intro" around a Post-it and a Base outside it, with the sequence "Intro"
- **WHEN** the template is inserted
- **THEN** the inserted page holds the Post-it and the Base at their places and no frame, and the sequence of slides is "A"

#### Scenario: An inserted page keeps the look of its template
- **GIVEN** a template whose document colour slot 2 is `#123456` and whose Post-it text size is 24, its page holding a Post-it whose fill follows slot 2 and whose text follows the document size, and a document whose colour slot 2 is `#ff0000` and whose Post-it text size is 12
- **WHEN** the template is inserted into the document
- **THEN** the inserted Post-it has the fill `#123456` and the text size 24 with no reference to a slot

#### Scenario: An inserted page is one patch operation
- **GIVEN** a document of one page and a template whose page holds a Base and a Post-it
- **WHEN** the template is inserted
- **THEN** the patch of the step holds one operation, which creates the page at the end of the list with its two shapes under their new ids
