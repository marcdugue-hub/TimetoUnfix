## ADDED Requirements

### Requirement: A board file made from a template holds the template's page alone

A board file made from a page template (for New board from template and Copy to my templates, spec `documents-page`) SHALL be a page template file (requirement "A page exported as a template is a self-contained one-page file") of the template's one page, with no frame and no slide sequence, the look written out as drawn, only the images its shapes show, and the title it is given: empty for a new board, the template's title for a copy. Reading a file that is not a page template SHALL be refused as when it is read as a template.

#### Scenario: A template with a frame gives a board file without it
- **GIVEN** a page template file titled "Team start" whose page "Teams" holds a frame "Intro" around a Post-it, a Base outside it and an image, with the sequence of slides "Intro"
- **WHEN** a board file is made from it with an empty title
- **THEN** the file reads as a document of one page "Teams" holding the Post-it, the Base and the image at their places, no frame, no slide sequence, the image asset in its archive, and an empty title

#### Scenario: A copy of a template keeps its title
- **GIVEN** a page template file titled "Team start" whose page holds a Post-it
- **WHEN** a board file is made from it with the title "Team start"
- **THEN** the file reads as a one-page document titled "Team start" holding the Post-it

#### Scenario: A file of two pages makes no board file
- **GIVEN** a valid `.ttufx` file of two pages
- **WHEN** a board file is made from it
- **THEN** it is refused as not one page
