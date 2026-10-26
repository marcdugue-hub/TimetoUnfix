# Spec Delta

## MODIFIED Requirements

### Requirement: A Base selected with a member carries that member

A shape whose container is also selected SHALL be carried by that container: the command SHALL NOT align it or resize it on its own, and it SHALL keep its offset from the container, so that it follows the container when the container moves and keeps its relative place when a Base is resized (see `shape-resize`). This SHALL hold at every depth: a shape whose ancestor — its parent, its parent's parent, and so on — is selected SHALL be carried, whether that ancestor is a Base, a Turf, a Crew or a Forum. A container that a command moves SHALL move every shape it contains with it, selected or not. A shape whose ancestors are not selected SHALL be aligned or resized on its own, and its containers SHALL NOT move.

#### Scenario: A member follows its Base when the Base is aligned
- **WHEN** the user selects a free bar, Shift-clicks a Base holding a Crew bar, and presses "Align top"
- **THEN** the Base and the Crew bar have moved by the same offset and the Crew bar is still a member of the Base

#### Scenario: A selected member of a selected Base is not aligned on its own
- **WHEN** the user clicks a Crew bar that is a member of a Base, Shift-clicks its Base, Shift-clicks a free bar, and presses "Align top"
- **THEN** the free bar takes the top edge of the Base and the Crew bar keeps its offset from the Base

#### Scenario: A member whose Base is not selected is aligned alone
- **WHEN** the user clicks a Crew bar that is a member of a Base, Shift-clicks a free bar, and presses "Align left"
- **THEN** the Crew bar is aligned on the free bar, and its Base has not moved

#### Scenario: A Turf carries the Crew it contains when it is aligned
- **WHEN** the user selects a free bar, Shift-clicks a Turf holding a Crew bar, and presses "Align top"
- **THEN** the Turf and the Crew bar have moved by the same offset, and the Crew bar is still contained by the Turf

#### Scenario: A shape carried through two depths is not aligned on its own
- **WHEN** the user clicks a Crew bar that lies in a Base through a Turf, Shift-clicks its Base, Shift-clicks a free bar, and presses "Align left"
- **THEN** the free bar is aligned on the Base, and the Crew bar keeps its offset from the Turf
