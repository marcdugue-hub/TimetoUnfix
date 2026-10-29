# Spec Delta

## MODIFIED Requirements

### Requirement: Layer ranks follow the layering of the norm

The system SHALL give each kind a layer rank that follows the layering L of `unfix/02-lire-le-schema.md`, back to front, in steps of 10 so that future layers can be placed between them: Base 20, Forum 30, every Turf type and the old Turf kind 40, Value Stream Crew 50, Governance Crew and Platform Crew 60, Capability Crew and the vertical Crews 70, every avatar kind, every Investment Horizon star, the lifecycle badge and every teaming option 80, Post-it 100, free text 110. The stars, the lifecycle badge and the teaming options take the rank of the avatars, so that the layer of the people and the annotations (L8) is one layer in which the newest shape is in front. The rank 90 stays reserved for any layer that the norm puts in front of the avatars and no kind uses it yet: the lifecycle badges (A3) and the teaming options share the rank 80 with the avatars and the stars. A shape SHALL be created in front of the shapes of the same or a lower rank and behind the shapes of a higher rank, as it already is for the Turf and the Crew bar. The rank is a property of the kind and SHALL NOT be written in the document. The user SHALL still be able to change the order by hand where the editor allows it. The free text and the Post-it are kinds of the editor and not unFIX symbols: their ranks are editor choices, and the free text sits in front so that a sentence drawn over a note stays readable.

#### Scenario: A Forum is drawn behind a Turf
- **WHEN** a document holds a Turf and the user creates a Forum
- **THEN** the Forum is before the Turf in the paint order and is drawn behind it

#### Scenario: A Governance Crew is drawn in front of a Value Stream Crew
- **WHEN** a document holds a Value Stream Crew and the user creates a Governance Crew
- **THEN** the Governance Crew is after the Value Stream Crew in the paint order

#### Scenario: A Capability Crew is drawn in front of a Platform Crew
- **WHEN** a document holds a Capability Crew and the user creates a Platform Crew
- **THEN** the Platform Crew is before the Capability Crew in the paint order

#### Scenario: A post-it is in front of every unFIX shape
- **WHEN** a document holds one Capability Crew and one avatar and the user creates a Post-it
- **THEN** the post-it is after the Capability Crew and after the avatar in the paint order

#### Scenario: An avatar is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates an avatar
- **THEN** the avatar is after both Crews in the paint order

#### Scenario: A Crew created later stays behind an avatar
- **WHEN** a document holds an avatar and the user creates a Capability Crew
- **THEN** the Capability Crew is before the avatar in the paint order

#### Scenario: A free text is in front of a Post-it
- **WHEN** a document holds a Post-it and the user creates a free text
- **THEN** the free text is after the Post-it in the paint order and is drawn in front of it

#### Scenario: A Post-it created later stays behind a free text
- **WHEN** a document holds a free text and the user creates a Post-it
- **THEN** the Post-it is before the free text in the paint order

#### Scenario: A star is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates a star
- **THEN** the star is after both Crews in the paint order

#### Scenario: A star and an avatar share a layer
- **WHEN** a document holds an avatar and the user creates a star, then the user creates a second avatar
- **THEN** the star is after the first avatar and before the second avatar in the paint order, since shapes of the same rank keep the order of creation

#### Scenario: A Post-it is in front of a star
- **WHEN** a document holds a star and the user creates a Post-it
- **THEN** the Post-it is after the star in the paint order

#### Scenario: A lifecycle badge is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates a lifecycle badge
- **THEN** the badge is after both Crews in the paint order

#### Scenario: A lifecycle badge, a star and an avatar share a layer
- **WHEN** a document holds an avatar and the user creates a lifecycle badge, then a star, then a second avatar
- **THEN** the badge is after the first avatar and before the star, and the star is before the second avatar in the paint order, since shapes of the same rank keep the order of creation

#### Scenario: A Post-it is in front of a lifecycle badge
- **WHEN** a document holds a lifecycle badge and the user creates a Post-it
- **THEN** the Post-it is after the badge in the paint order

#### Scenario: A teaming option is in front of every Crew
- **WHEN** a document holds a Capability Crew and a Value Stream Crew and the user creates a teaming option
- **THEN** the stamp is after both Crews in the paint order

#### Scenario: A teaming option, a lifecycle badge and an avatar share a layer
- **WHEN** a document holds an avatar and the user creates a teaming option, then a lifecycle badge, then a second avatar
- **THEN** the stamp is after the first avatar and before the badge, and the badge is before the second avatar in the paint order, since shapes of the same rank keep the order of creation

#### Scenario: A Post-it is in front of a teaming option
- **WHEN** a document holds a teaming option and the user creates a Post-it
- **THEN** the Post-it is after the stamp in the paint order
