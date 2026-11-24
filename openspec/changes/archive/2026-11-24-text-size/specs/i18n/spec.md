## ADDED Requirements

### Requirement: The text size control is named in both languages

The system SHALL name the text size control in the language of the interface, in every toolbar that holds it: the field "Text size" in English and "Taille du texte" in French, the minus button "Decrease text size" and "Réduire la taille du texte", the plus button "Increase text size" and "Augmenter la taille du texte", and the Auto button "Automatic size" and "Taille automatique", as accessible names and tooltips. The placeholder "—" of a mixed selection and the numbers of the field SHALL be the same in both languages. Switching the language SHALL rename the control at once, SHALL keep the value shown and the typing in progress, and SHALL NOT change the document.

#### Scenario: The size control is named in French
- **WHEN** the interface is in French and a Post-it is selected
- **THEN** the field of its toolbar is named "Taille du texte" and the minus, plus and Auto buttons are named "Réduire la taille du texte", "Augmenter la taille du texte" and "Taille automatique", with the same tooltips

#### Scenario: The size control follows the language
- **WHEN** a Governance Crew is selected with the interface in French, and the user switches to English
- **THEN** the field is named "Text size" and the buttons "Decrease text size", "Increase text size" and "Automatic size", and the document is unchanged
