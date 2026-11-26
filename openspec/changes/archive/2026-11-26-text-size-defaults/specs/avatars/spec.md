## ADDED Requirements

### Requirement: The name of an avatar follows the avatar names size of the document

The name of an avatar that holds no size of its own SHALL be drawn at the size the document gives to the avatar names (see "The document gives a text size to each family of elements" in `text-style`), and at 8 when the document gives none. Its own size, when it holds one, SHALL win. At a size of the family, the name SHALL be laid out as at an imposed size: one plain line centred under the disc, drawn beyond both sides of its box when it is wider, visible and never cut (see "The name of an avatar has a text box under its disc" in `text-box`), the avatar keeping its size. The open name field SHALL show the name at the same size, and its text box SHALL hug the name at that size.

#### Scenario: Avatar names at 12 are drawn at 12
- **WHEN** an avatar is named "Alice" and the user sets the avatar names size to 12 in the Properties dialog and presses Apply
- **THEN** "Alice" is drawn at 12 under the disc and the avatar keeps its size and holds no size of its own

#### Scenario: The open name is at the family size
- **WHEN** the avatar names size is 12 and the user double clicks the name "Alice" of an avatar
- **THEN** the name field is open and shows "Alice" at 12

#### Scenario: A long name at the family size is drawn whole
- **WHEN** an avatar is named "Alexandra Montgomery" and the avatar names size is 20
- **THEN** the whole name is drawn at 20 on one line, centred under the disc and beyond both sides of its field, and nothing is cut
