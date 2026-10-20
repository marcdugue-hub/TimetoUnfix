# Spec Delta

## ADDED Requirements

### Requirement: The text controls are translated

The system SHALL show the labels, tooltips and messages of the text controls (the buttons and the field of the formatting toolbar, the names of the formats) in French or in English, following the language of the interface, with the same rules as the rest of the interface. Switching the language while a post-it is open for editing SHALL change those labels at once, SHALL keep the post-it open, and SHALL NOT change the text, the selection in the text or the document. The name of the Post-it in the palette is the same in both languages. The formatted text of a shape is content and SHALL NOT be translated.

#### Scenario: The toolbar follows the language
- **WHEN** the interface is in French and the user selects text in an open post-it
- **THEN** the tooltips of the toolbar buttons are in French, and they are in English after the user switches to English

#### Scenario: Switching while editing keeps the edit
- **WHEN** the user types "Plan" in an open post-it, selects it, and switches the language
- **THEN** the post-it is still open, the text "Plan" is still selected, and the toolbar is labeled in the new language

#### Scenario: The post-it keeps its name
- **WHEN** the interface is in French and in English
- **THEN** the palette button of the post-it is named "Post-it" in both

#### Scenario: The text is not translated
- **WHEN** a post-it holds "Bonjour" and the user switches the language to English
- **THEN** the post-it still holds "Bonjour"

#### Scenario: The link field is translated
- **WHEN** the interface is in French and the user opens the link field
- **THEN** the field is labeled in French
