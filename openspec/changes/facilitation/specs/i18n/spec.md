# Spec Delta

## ADDED Requirements

### Requirement: The facilitation is named in both languages

The words of the facilitation (spec `facilitation`) SHALL follow the language of the interface: the toggle "Lead the workshop" / "Animer l'atelier", the status "Following <name>" / "Vous suivez <name>", and the tooltip of a disabled Present button "Only an owner can present" / "Seul un propriétaire peut présenter". A name is content and SHALL NOT be translated. Switching the language SHALL rename them at once, and both dictionaries SHALL hold their keys.

#### Scenario: The facilitation is written in English
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board in English
- **WHEN** Ada presses the button named "Lead the workshop"
- **THEN** Bob's top bar shows "Following Ada"

#### Scenario: The facilitation is written in French
- **GIVEN** a signed-in owner named "Ada" and a guest named "Bob" on the same online board in French
- **WHEN** Ada presses the button named "Animer l'atelier"
- **THEN** Bob's top bar shows "Vous suivez Ada", and Bob's Present button has the tooltip "Seul un propriétaire peut présenter"

#### Scenario: The facilitation words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Lead button, of the follow status and of the Present tooltip is in both
