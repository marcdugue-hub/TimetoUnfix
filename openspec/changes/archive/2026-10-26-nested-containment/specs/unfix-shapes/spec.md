# Spec Delta

## MODIFIED Requirements

### Requirement: The seven Crew types differ by fill, orientation and size

The system SHALL offer seven kinds of Crew, each a rounded rectangle with a solid fill, a black outline and no gradient, and the soft shadow of `shape-shadows` (V2, V3, V6 in `unfix/02-lire-le-schema.md`; V3 draws no shadow, the shadow is a choice of the editor). The fill of each type SHALL be the one of the palette in section 2 of that file. Value Stream, Governance and Platform SHALL be horizontal bars created at 452 by 44; Facilitation, Experience and Partnership SHALL be vertical bars created at 56 by 266; Capability SHALL be a block created at 136 by 128 with a larger corner radius than the bars. The Value Stream Crew is the kind formerly called Crew bar. A Crew SHALL be a container and a contained shape at once, like every Crew kind: it is hit on its whole surface, it contains the shapes drawn inside it — avatars, text, the shapes later changes add — which follow it when it moves, and it is itself contained by the topmost container drawn below it, a Base, a Turf or a Forum (see `shape-lifecycle`), whose footprint it adds to (see `base-non-overlap`).

#### Scenario: A Governance Crew is a blue horizontal bar
- **WHEN** the user creates a Governance Crew
- **THEN** it is drawn as a rounded rectangle filled with `#5abdfa`, outlined in black, 452 wide and 44 high

#### Scenario: A Platform Crew is a green horizontal bar
- **WHEN** the user creates a Platform Crew
- **THEN** its fill is `#5afa84`, and it is 452 wide and 44 high

#### Scenario: A Facilitation Crew is a violet vertical bar
- **WHEN** the user creates a Facilitation Crew
- **THEN** its fill is `#715afa`, and it is 56 wide and 266 high

#### Scenario: An Experience Crew is a pink vertical bar
- **WHEN** the user creates an Experience Crew
- **THEN** its fill is `#fa5ad0`, and it is 56 wide and 266 high

#### Scenario: A Partnership Crew is a lemon vertical bar
- **WHEN** the user creates a Partnership Crew
- **THEN** its fill is `#e7fa5a`, and it is 56 wide and 266 high

#### Scenario: A Capability Crew is a rounded block
- **WHEN** the user creates a Capability Crew
- **THEN** its fill is `#fa5a5a`, it is 136 wide and 128 high, and its corner radius is larger than that of a Value Stream Crew

#### Scenario: The Value Stream Crew keeps its fill
- **WHEN** the user creates a Value Stream Crew
- **THEN** its fill is `#fad45a`, and it is 452 wide and 44 high

#### Scenario: Every Crew type is carried by its Base
- **WHEN** the user creates a Base and one Crew of each type inside it, and drags the Base by its outline
- **THEN** the seven Crews move with the Base

#### Scenario: A Crew carries the avatars drawn on it
- **WHEN** the user creates a Governance Crew inside a Base, then two avatars whose centers lie on the Governance Crew, and drags the Governance Crew
- **THEN** both avatars move with the Governance Crew

### Requirement: The ten Forum types are white cards with a double outline

The system SHALL offer ten kinds of Forum, one per type in `unfix/04-forums.md`. A Forum SHALL be drawn as a rounded card filled with white and bordered by two lines: a black inner line and an outer rim in the color of its type (V7 in `unfix/02-lire-le-schema.md`), never as a colored fill. The rim of the four types of the kit SHALL be: Regional `#c3fdbb`, Functional `#fdedbb`, Market `#bbe4fd`, Technological `#fdbbec`. The six types that the kit does not draw (Business Model, Channel, Customer Journey, Organizational, Product, Seasonal) SHALL use a pastel of the color of their card frame, which is an editor choice and not an unFIX fact (evidence level I): Business Model `#bbfdf6`, Channel `#fdbbbb`, Customer Journey `#d5c8fd`, Organizational `#e8bbfd`, Product `#fdd5bb`, Seasonal `#e7fdbb`. A Forum SHALL be created at 143 by 226 document units, SHALL contain the shapes drawn inside it, which follow it when it moves, and SHALL be contained by the topmost container drawn below it (see `shape-lifecycle`): since a Forum is drawn behind the Turf and the Crews, that is a Base in practice. The ten rims SHALL be pairwise different.

#### Scenario: A Regional Forum is a white card with a green rim
- **WHEN** the user creates a Regional Forum
- **THEN** it is drawn white, with a black inner line and an outer rim `#c3fdbb`, 143 wide and 226 high

#### Scenario: A Forum is never a colored fill
- **WHEN** the user creates a Technological Forum
- **THEN** the fill of the card is white and the color `#fdbbec` appears only on the rim

#### Scenario: Every Forum type has its own rim
- **WHEN** the user creates one Forum of each of the ten types
- **THEN** the ten rim colors are different from one another

#### Scenario: A Forum is carried by its Base
- **WHEN** the user creates a Base and a Market Forum inside it, and drags the Base by its outline
- **THEN** the Forum moves with the Base

#### Scenario: A Forum carries the avatars drawn on it
- **WHEN** the user creates a Market Forum inside a Base, then an avatar whose center lies on the Forum, and drags the Forum
- **THEN** the avatar moves with the Forum
