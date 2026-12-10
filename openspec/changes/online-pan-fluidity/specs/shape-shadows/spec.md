## ADDED Requirements

### Requirement: The shadows rest while the camera moves

The system SHALL draw the board without any shadow while the camera moves: from a camera step that follows another within the rest delay of 150 ms, whatever moves the camera (wheel, drag of the board, pinch, zoom, follow mode). Once the camera has been still for the rest delay, every shadow SHALL be drawn again as at rest. A single camera step SHALL keep the shadows. The document, the shadows setting, the history and exports SHALL NOT change.

#### Scenario: The shadows rest during a wheel pan
- **GIVEN** the shadows switch is on and a page holds a Post-it and a Crew
- **WHEN** the user pans the board with 20 wheel steps, one every 16 ms
- **THEN** before the last step the bodies of the Post-it and of the Crew draw no shadow, and the shadows switch is still on

#### Scenario: The shadows rest during a wheel zoom
- **GIVEN** the shadows switch is on and a page holds a Post-it
- **WHEN** the user zooms with 20 wheel steps with Cmd/Ctrl held, one every 16 ms
- **THEN** before the last step the body of the Post-it draws no shadow

#### Scenario: The shadows come back when the camera rests
- **GIVEN** the user has panned a page holding a Post-it and a Crew with 20 wheel steps
- **WHEN** the camera stays still after the last step
- **THEN** no shadow is drawn during the first 100 ms after the last step, and within 500 ms of it each body refers to the shadow filter again and draws the shadow of "Every element casts the same soft shadow, lit from the top left"

#### Scenario: A single camera step keeps the shadows
- **GIVEN** the shadows switch is on and a page holds a Post-it
- **WHEN** the user presses the zoom-in button of the zoom controls once
- **THEN** the body of the Post-it draws its shadow at once and at every moment of the next 300 ms

#### Scenario: A drag keeps its shadows
- **GIVEN** the shadows switch is on and a page holds two Post-its
- **WHEN** the user drags one Post-it 200 pixels to the right in 30 pointer moves, one every 16 ms
- **THEN** during the drag the bodies of both Post-its draw their shadows

#### Scenario: Resting shadows change nothing else
- **GIVEN** a Post-it is selected and the history holds one step
- **WHEN** the user pans the board with 20 wheel steps and the camera rests again
- **THEN** the document is the one before the pan, the Post-it is still selected, the history still holds one step, and the shadows switch is on

## MODIFIED Requirements

### Requirement: The shadows keep the board fluid

The system SHALL keep the budget of "Interaction stays fluid at baseline size" (see `board-core`) with every shadow drawn: a pointer move event SHALL be handled, from the browser event to the updated drawing, in at most 8 ms at the 95th percentile, and the median frame interval SHALL stay within 10 % of the refresh interval of an idle page, on a document of 10 Bases and 200 shapes in which every kind of the table casts its shadow, with the shadows switch on. The budget SHALL hold with the shadow of "Every element casts the same soft shadow, lit from the top left" as it is drawn, not with the shadows turned off or simplified during a gesture that moves, draws or resizes shapes. While the camera moves, the shadows rest as "The shadows rest while the camera moves" says.

#### Scenario: Free drag with every shadow at baseline size
- **WHEN** the shadows switch is on, the document holds 10 Bases and 200 shapes among which every kind of the table appears (Bases with and without a fill, Turfs, Crews, Forums, avatars, stars, badges, teaming options, Post-its, free texts, images, cards and a legend), and the user drags a Base with 19 members through free area with 120 pointer moves
- **THEN** the 95th percentile of the move handling time is at most 8 ms and the median frame interval is within 10 % of the idle refresh interval
