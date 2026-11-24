## ADDED Requirements

### Requirement: A slide shows the background color of its page

The system SHALL draw each slide of a running presentation on the background color of the page that holds its frame (see "Each page has a background color" in `pages`): inside the frame, every point that no shape covers SHALL be of that color, `#f2f2f2` for a page with the default background. Going to a slide of another page SHALL show the background color of that page at once. The cover that hides the outside of the frame (see "The presentation shows the slide alone, full screen") SHALL stay the board grey `#f2f2f2` whatever the background of the page, so that the slide reads as a rectangle on the screen. No grid is drawn on a slide, whatever the color of its page. Ending the presentation SHALL show the board of the page that becomes current on its own background color. The presentation SHALL NOT change the background color of any page.

#### Scenario: The slide is drawn on the color of its page
- **WHEN** the page that holds the frame "A" has the background `#d6edfe`, a Crew bar lies in the left half of "A", and the user starts the presentation
- **THEN** the pixel at the middle of the right half of the frame, where no shape is drawn, is `#d6edfe`

#### Scenario: The cover around the slide stays the board grey
- **WHEN** the window is 1280 by 800, the page that holds the frame "A" of 1280 by 720 has the background `#000000`, and the user starts the presentation
- **THEN** the pixels of the band from y 0 to y 40 of the window are `#f2f2f2`, and the pixel at the middle of the window, where no shape is drawn, is `#000000`

#### Scenario: Each slide takes the color of its own page
- **WHEN** the first page has the background `#ffe2df` and holds the frame "A", the second page has the default background and holds the frame "B", the transition is cut, the presentation shows "A", and the user presses the right arrow
- **THEN** the empty middle of the slide "A" was `#ffe2df`, and the empty middle of the slide "B" is `#f2f2f2`

#### Scenario: Escape gives back the board on the color of its page
- **WHEN** the first page has the background `#ffe2df`, holds no frame and is current, the second page has the default background and holds the frame "B", the only slide, and the user starts the presentation and presses Escape
- **THEN** the first page is current and the board is drawn on `#ffe2df`
