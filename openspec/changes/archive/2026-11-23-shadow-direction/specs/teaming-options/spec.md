## ADDED Requirements

### Requirement: The four Teaming Options are four rows of one table

The system SHALL offer the Teaming Options of the unFIX cards (cards 111 to 114, `unfix/cartes/README.md`, section 3 of `unfix/07-annotations-du-schema.md`) as four kinds of shape, each one row of the table of definitions: **Steady Team** (`teamSteady`), **Dynamic Team** (`teamDynamic`), **Mission Team** (`teamMission`) and **Liquid Team** (`teamLiquid`). The kinds are the two axes of the cards: the **boundary** of the circle, plain when the members change rarely and dashed when they change frequently, and the **length of the arrows**, long when the team is long-lived and short when it is short-lived. Steady SHALL be plain with long arrows, Dynamic dashed with long arrows, Mission plain with short arrows and Liquid dashed with short arrows. A stamp SHALL be drawn from vector primitives of its definition, never from an image of the cards, as: a circle outline in black, filled white, plain or dashed; four black dots inside the circle, the same for the four kinds, which stand for the members; and two black arrows, one on each side of the circle, pointing away from it, of the same length on both sides. A long arrow SHALL run from the circle to the edge of the box of the shape, and a short arrow SHALL be 40 percent as long as a long one. A stamp SHALL carry no text: it cannot be opened for editing, has no label and no text box, and the font and the text colour do not apply to it. A stamp SHALL cast the shadow of every element under its circle, its dots and its arrows (see `shape-shadows`) and SHALL NOT rotate. The four kinds SHALL share one behaviour: they are one annotation with four types, not four different shapes, and a rule SHALL read the definition of the kind and never its key. The table is the only place that knows the four rows. The norm lists the Teaming Options among the cards that are not drawn on the diagram (A6 in `unfix/02-lire-le-schema.md`): the stamp is a choice of the editor, drawn after the cards (`unfix/cartes/en/teaming-options/`, documentation only, never bundled), and its proportions are editor choices where `unfix/` is silent.

#### Scenario: The table holds the four team kinds
- **WHEN** the board is opened
- **THEN** the definitions hold the kinds `teamSteady`, `teamDynamic`, `teamMission` and `teamLiquid`, each with the boundary and the arrows listed above, and none of them carries text

#### Scenario: A Steady Team is a plain circle with long arrows
- **WHEN** the user creates a Steady Team
- **THEN** it is drawn as a circle outlined in black with a plain outline and four black dots inside, and two arrows that run from the circle to the left and the right edges of its box

#### Scenario: The four stamps differ by boundary and arrow length
- **WHEN** a document holds one stamp of each of the four kinds
- **THEN** the circle outline is plain for Steady and Mission and dashed for Dynamic and Liquid, the arrows are long for Steady and Dynamic and short for Mission and Liquid, and every stamp has four dots

#### Scenario: A short arrow is shorter than a long one
- **WHEN** a document holds a Steady Team and a Mission Team of the same size
- **THEN** each arrow of the Mission Team is 40 percent as long as an arrow of the Steady Team, and the two arrows of each stamp have the same length

#### Scenario: A team stamp has no text
- **WHEN** the user double clicks a stamp, then selects it and presses Enter
- **THEN** no text is open for editing and the stamp holds no text

#### Scenario: A team stamp casts the shadow and does not rotate
- **WHEN** the user creates a stamp while the shadows switch is on and selects it
- **THEN** its circle, its dots and its arrows are drawn with the shadow of every element and no rotation handle is shown

## REMOVED Requirements

### Requirement: The four Teaming Options are four kinds of one table

**Reason**: Replaced by "The four Teaming Options are four rows of one table" (change `shadow-direction`, issue #176): the scenario "A team stamp casts no shadow and does not rotate" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
