## ADDED Requirements

### Requirement: A marker of an opened document is 64 by 64

When a document is opened, the system SHALL set, once and in memory, every Base whose box is under the threshold of `base-marker` (a width or a height under 96) to 64 by 64 document units around its center, so that a file written before this change, or edited by hand, opens with markers that are circles of the size of the definition. The normalization SHALL be done next to the recomputation of "The parents of an opened document are recomputed", SHALL change nothing but the position and the size of these Bases, SHALL NOT be an undo step, SHALL put nothing in the history and SHALL NOT mark the window modified. The file SHALL be written again only at the next save, with the new size, and the format version SHALL stay 1: no field is added and a file written before this change already holds position and size. A Base that reaches 96 on both sides and a file that holds no marker SHALL open exactly as before.

#### Scenario: An older file with a small Base opens as a 64 by 64 marker
- **WHEN** a `.ttufx` file holds an empty Base that is 40 by 40 at (100, 100) and the user opens it
- **THEN** the Base is 64 by 64, its center is (120, 120), and it is drawn as a marker

#### Scenario: An older file with an oval Base opens as a circle
- **WHEN** a `.ttufx` file holds an empty Base that is 80 by 60 and the user opens it
- **THEN** the Base is 64 by 64 around the center it had, and the ring is a circle

#### Scenario: The normalization is not an undo step and not a modification
- **WHEN** a file whose Base is 40 by 40 is opened, and the user presses undo
- **THEN** nothing changes, the history of the new window is empty, and the window is not marked modified

#### Scenario: Saving after an open writes the normalized size
- **WHEN** a `.ttufx` file whose Base is 40 by 40 is opened and saved again
- **THEN** the `document.json` of the new file gives the Base the width 64 and the height 64, and the format version is 1

#### Scenario: A Base of 96 by 96 opens unchanged
- **WHEN** a `.ttufx` file holds an empty Base that is 96 by 96 and the user opens it
- **THEN** the Base is 96 by 96 and it is drawn as a Base
