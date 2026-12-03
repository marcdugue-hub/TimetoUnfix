## ADDED Requirements

### Requirement: The lock is named in both languages

The system SHALL name the lock in the language of the interface: the button of the shape toolbar and the item of the context menu "Lock" and "Unlock" in English, "Verrouiller" and "Déverrouiller" in French, as accessible names, tooltips and labels; the padlock drawn on a locked element "Locked" and "Verrouillé"; and the row of the Help dialog "Lock or unlock" and "Verrouiller ou déverrouiller". The keys of the shortcut SHALL be written the same in both languages. Switching the language SHALL rename them at once and SHALL NOT change the document; the document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The lock is named in French
- **WHEN** the interface is in French, a Post-it is locked, and the user right clicks it
- **THEN** the fifth item of the menu reads "Déverrouiller" and the padlock of the Post-it is named "Verrouillé"

#### Scenario: The lock is named in English
- **WHEN** the interface is in English and the user selects a Platform Crew
- **THEN** the lock button of its toolbar is named "Lock", and after a press it is named "Unlock"
