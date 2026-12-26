## ADDED Requirements

### Requirement: The privacy page shows its sections as cards

The privacy page SHALL wear the card treatment of the documents page (spec `documents-page`, "The documents page and its dialogs wear the tokens"), from the design tokens only: the page SHALL have the alternate background colour of the tokens (`--ttufx-color-background-alt`), and each of its sections (What is stored, What it is used for, Where, How long, Backups, Cookies, Deleting your data, Contact) SHALL be a card of its own with the surface colour, the border colour, the card radius and the card shadow of the tokens. The logo of the theme and the title "Privacy" SHALL stay above the cards, on the page background. The texts, the links and the order of the sections SHALL stay as they are. Under the default theme and under the example theme of `deploy/theme/`, every text of a card SHALL have a contrast ratio of at least 4.5 to 1 with the background of the card. At a phone width the cards SHALL fit the width of the screen, without horizontal scrolling. The first block of a card, a paragraph or a list, SHALL sit at the same distance below the heading of the card.

#### Scenario: The privacy sections are cards on the page background
- **GIVEN** a browser whose language is `en-US`, a window of 1280 by 800 pixels and a server with the default theme
- **WHEN** a visitor opens `/privacy`
- **THEN** the page has the background `#f4f4f4`, the eight sections, in the order What is stored, What it is used for, Where, How long, Backups, Cookies, Deleting your data, Contact, each have the background `#ffffff`, a 1px solid border `#d0d0d0` and a radius of 8 pixels, and the title "Privacy" is inside none of them

#### Scenario: The privacy cards stay readable under the example theme
- **GIVEN** a browser whose language is `en-US` and a server whose theme is the example theme of `deploy/theme/`
- **WHEN** a visitor opens `/privacy`
- **THEN** each of the eight sections has the background `#ffffff` and a 1px solid border `#d0d0d0`, and the colour of its heading and of each of its paragraphs and items has a contrast ratio of at least 4.5 to 1 with that background

#### Scenario: The privacy cards fit a phone screen
- **GIVEN** a browser whose language is `en-US`, a window of 390 by 844 pixels and a server with the default theme
- **WHEN** a visitor opens `/privacy`
- **THEN** each of the eight sections has the background `#ffffff`, lies between the left and the right edges of the window, and the page scrolls only vertically

#### Scenario: The first list of a privacy card sits as close to its heading as a first paragraph
- **GIVEN** a browser whose language is `en-US`, a window of 1280 by 800 pixels and a server with the default theme
- **WHEN** a visitor opens `/privacy`
- **THEN** in the section How long, the space between the heading and its list equals the space between the heading and the first paragraph of the section What is stored
