## ADDED Requirements

### Requirement: The frames and the frame ratio travel in the file

The system SHALL write a frame (see `frames`) in `document.json` like any other shape of its page, with the key of its kind (`frame`), its position, its width, its height and its place in the paint order, and its name in an optional `name` field written when the name is not empty; it SHALL write no `text`, no parent, no fill, no angle, no style and no other field for it. The system SHALL write the frame ratio of the document as an optional `frameRatio` member of the settings of `document.json`, the string `"4:3"`, only when the document records 4:3; a document whose ratio is 16:9 SHALL write no `frameRatio`, so that a document without a frame or a ratio is written exactly as before this change. Reading SHALL give the frames and the ratio back as they were written. A file without `frameRatio`, or whose `frameRatio` is not `"4:3"` (the string `"16:9"` included), SHALL open with the ratio 16:9, with no alert, and the next save SHALL write no `frameRatio`. A frame read with no `name`, or with a `name` that is not a string, SHALL open with an empty name. The height of a frame SHALL be read as derived data: a frame SHALL open with the height that its width and the ratio of the document give, whatever height the file wrote, with no undo step and without marking the document modified. The format version SHALL NOT change. Saving SHALL stay repeatable: two saves of the same document at the same time give the same bytes.

#### Scenario: A frame survives a save and an open
- **WHEN** the user creates a frame, renames it "Intro", moves it, saves and opens the file
- **THEN** the new window shows one frame named "Intro" at the same place with the same size, behind every other shape

#### Scenario: A frame writes its kind, its box and its name only
- **WHEN** the user saves a document that holds a frame named "Intro" and reads `document.json`
- **THEN** the frame holds the kind `frame`, its position, its size and `"name": "Intro"`, and no `text`, parent, fill, angle or style field, and the manifest has the format version 2

#### Scenario: The 4:3 ratio survives a save and an open
- **WHEN** the user applies the frame ratio 4:3, saves, and a fresh page opens the file
- **THEN** the Properties dialog of the new window shows "4:3", and a frame created there is 960 by 720

#### Scenario: A 16:9 document writes no ratio
- **WHEN** the user saves a new document that holds a frame and reads `document.json`
- **THEN** the settings of the document hold no `frameRatio` member

#### Scenario: A file without the ratio opens in 16:9
- **WHEN** a `.ttufx` file whose `document.json` holds no `frameRatio` is opened
- **THEN** the Properties dialog shows "16:9" and a frame created there is 1280 by 720

#### Scenario: An unknown ratio reads as 16:9
- **WHEN** a file whose settings hold `"frameRatio": "21:9"` is opened and saved again
- **THEN** the file opens with no alert, the Properties dialog shows "16:9", and the new `document.json` holds no `frameRatio`

#### Scenario: The height of a frame is fitted when the file is opened
- **WHEN** a file written by hand holds a frame 1280 wide and 500 high and no `frameRatio`, and it is opened
- **THEN** the frame is 1280 by 720 with its top left corner where the file put it, the history holds no step, and the document is not modified

#### Scenario: A frame with no name opens unnamed
- **WHEN** a file written by hand holds a frame with no `name` field and it is opened
- **THEN** the frame is drawn with no name and is selected by a click on its line

#### Scenario: Saving frames is repeatable
- **WHEN** the clock is fixed and a document with two frames and the ratio 4:3 is saved twice
- **THEN** the two files are byte for byte identical
