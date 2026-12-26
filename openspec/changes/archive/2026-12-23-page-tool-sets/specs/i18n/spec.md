## ADDED Requirements

### Requirement: The Tools dialog of a page is named in both languages

The system SHALL write the Tools… action of the menu of actions of a page row and every word of the Tools dialog of a page (see "Setting the tool set of a page from its menu" in `pages`) in the language of the interface, each from a key of its own in the dictionaries of both languages, which SHALL hold the same keys, with no name that falls back to a key and no empty label. The words SHALL be, in English and then in French: the action "Tools…" and "Outils…"; the name of the dialog "Tools of the page “<name>”" and "Outils de la page « <name> »"; the families "unFIX" and "unFIX", "Common" and "Commun", "Diagram" and "Diagramme", "Presentation" and "Présentation"; the columns "Owner" and "Propriétaire", "Participants" and "Participants"; the accessible name of a switch "<family> for <column>" and "<family> pour <column>" (for example "Diagram for Participants" and "Diagramme pour Participants"); the Close button "Close" and "Fermer". The name of a page is content: it SHALL NOT be translated. The dialog being modal, it SHALL open in the language that the window has. No word of the interface SHALL be written into the document by the dialog: the tool set of a page holds the names of the families of the file format only (see `document-file`, "The tool set of a page travels in the file").

#### Scenario: The Tools dialog follows the language
- **WHEN** the interface is in French, the user opens the Tools dialog of the page "Cible", closes it, switches to English and opens it again
- **THEN** the first time the dialog is named "Outils de la page « Cible »", its rows read unFIX, Commun, Diagramme and Présentation, its columns Propriétaire and Participants, and its button Fermer; the second time it is named "Tools of the page “Cible”", its rows read unFIX, Common, Diagram and Presentation, its columns Owner and Participants, and its button Close

#### Scenario: The Tools action is named in French
- **WHEN** the interface is in French and the user opens the menu of actions of a page row
- **THEN** the fourth action reads "Outils…"
