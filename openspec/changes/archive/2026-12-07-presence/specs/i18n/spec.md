# Spec Delta

## ADDED Requirements

### Requirement: The presence is named in both languages

The list of participants, the label of a pointer and the lock of a held element (spec `presence`) SHALL follow the language of the interface like the other controls of the top bar: the marker of the participant itself " (you)" / " (vous)", the fallback names "Owner" / "Propriétaire", "Guest" / "Invité" and "Reader" / "Lecteur", the lock "Selected by <name>" / "Sélectionné par <name>", the avatar of the others "<n> more participants" / "<n> autres participants", and the list itself "Participants" / "Participants". A name a participant gave or the display name of an owner is content and SHALL NOT be translated. Switching the language SHALL rename them at once, the document SHALL hold none of these words, and both dictionaries SHALL hold their keys.

#### Scenario: The presence is written in English
- **GIVEN** a signed-in owner named "Ada" and a reader on the same online board in English, holding one Post-it
- **WHEN** Ada selects the Post-it
- **THEN** Ada's top bar holds a list named "Participants" with the avatars "Ada (you)" and "Reader", and the reader's page shows over the Post-it a lock named "Selected by Ada"

#### Scenario: The presence is written in French
- **GIVEN** a signed-in owner named "Ada" and a reader on the same online board in French, holding one Post-it
- **WHEN** Ada selects the Post-it
- **THEN** Ada's top bar holds a list named "Participants" with the avatars "Ada (vous)" and "Lecteur", and the reader's page shows over the Post-it a lock named "Sélectionné par Ada"

#### Scenario: The presence words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the list of participants, of the pointer and of the lock is in both
