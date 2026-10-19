# i18n Specification

## Purpose
Defines the language of the interface: French and English, which one is used at start, how the user switches, and what stays untranslated. It keeps the document free of interface text so that a document does not depend on the language of the person who made it.

## Requirements

### Requirement: The interface speaks French or English

The system SHALL show every label, tooltip name and message of the interface in French or in English. At start the language SHALL be French when the locale reported by the host is French, whatever the region, and English otherwise. The user SHALL be able to switch the language at any time with a control in the toolbar; the switch SHALL take effect at once, without reloading the page and without touching the document, the selection, the armed tool or the camera. The language is not remembered between sessions in this change. A text that has no translation SHALL fall back to English rather than show a key.

#### Scenario: A French locale starts in French
- **WHEN** the board is opened with a French locale (for example `fr-CA`)
- **THEN** the Open, Save and non-overlap controls and the palette are labeled in French

#### Scenario: Any other locale starts in English
- **WHEN** the board is opened with a German locale
- **THEN** the same controls are labeled in English

#### Scenario: Switching changes every label at once
- **WHEN** the interface is in English and the user switches to French
- **THEN** the labels of Open, Save, the non-overlap switch, the language control and every palette button change to French without a reload

#### Scenario: Switching leaves the session as it is
- **WHEN** a shape is selected, a tool is armed and the user switches the language
- **THEN** the shape is still selected, the tool is still armed and the document is unchanged

#### Scenario: Messages follow the language
- **WHEN** the interface is in French and the user opens a refused file
- **THEN** the alert is written in French, and it is written in English after the user switches to English

### Requirement: unFIX terms are not translated

The system SHALL keep the unFIX terms in English in both languages: Base, Crew, Turf, Forum, Captain, Chair and Chief (`unfix/10-sources-et-limites.md`). The words around them are translated.

#### Scenario: Base and Turf keep their names
- **WHEN** the interface is in French
- **THEN** the palette buttons for the Base and the Turf are named "Base" and "Turf"

#### Scenario: Crew keeps its name inside a translated phrase
- **WHEN** the interface is in French
- **THEN** the palette button of the Crew bar contains the word "Crew" and is otherwise French

### Requirement: The document holds no interface text

The system SHALL NOT write into the document or into the file any text that belongs to the interface or depends on the interface language. A kind is identified in the document by a key and is named for the user only by the interface.

#### Scenario: A document does not know its language
- **WHEN** the same shapes are drawn in French and in English
- **THEN** the two documents are identical
