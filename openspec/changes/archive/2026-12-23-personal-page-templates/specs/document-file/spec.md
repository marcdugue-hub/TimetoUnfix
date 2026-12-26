## ADDED Requirements

### Requirement: A page exported as a template is a self-contained one-page file

A page exported as a template SHALL be a page template file (requirement "A page template is a one-page document file") holding one page: the name, background, tool set, shapes, groups and connectors of the source page at their places, and only the images they show. Frames, the slide sequence, document colours and text-size settings SHALL be left out; colours and text sizes that followed the document SHALL be written out as drawn, so the file looks the same in any document.

#### Scenario: The exported file holds the page and the images it shows
- **GIVEN** a signed-in owner's online board whose page "Crews" holds a Base, a group of two Post-its, a connector between them and an image, and whose other page "Other" holds a second image
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** its `document.json` holds one page named "Crews" with the Base, the two Post-its in their group, the connector attached to both and the image, each at the place it had, and its archive holds the first image and not the second

#### Scenario: Frames are left out and the rest keeps its place
- **GIVEN** a page "Crews" holding a frame "Intro" around a Post-it, and a Base outside the frame, with the sequence of slides "Intro"
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** the page holds the Post-it and the Base at the places they had, no frame, and the document holds no slide sequence

#### Scenario: Document colours and text sizes are written out
- **GIVEN** a document whose colour slot 2 is `#123456` and whose Post-it text size is 24, and a page "Crews" holding a Post-it whose fill follows slot 2 and whose text follows the document size, and a page background following slot 2
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** the Post-it has the fill `#123456` and the text size 24 with no reference to a slot, the page has the background `#123456` with no reference, and the document holds no document colours and no text sizes

#### Scenario: The tool set travels with the page
- **GIVEN** a page "Crews" that hides the Diagram family in its Owner column
- **WHEN** the owner exports "Crews" as a template and the template's file is read
- **THEN** its page hides the Diagram family in its Owner column and nothing else

#### Scenario: An exported template keeps its look in another document
- **GIVEN** a template exported from a page holding a Post-it whose fill followed slot 2 `#123456` and whose text followed the document size 24
- **WHEN** the template's file is opened as a document of the application whose colour slot 2 is then set to `#ff0000` and Post-it text size to 12 in Properties
- **THEN** the Post-it keeps the fill `#123456` and the text size 24
