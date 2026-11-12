## ADDED Requirements

### Requirement: The Presentation panel is named in both languages

The system SHALL write every word of the Presentation button and of the Presentation panel (see `presentation`) in the language of the interface, from keys of the dictionaries of `src/i18n/` that exist in both languages, with the same rules as the rest of the interface: no name that falls back to a key, no empty label, and a switch of language that needs no reload. The words SHALL be, in English and then in French: the Presentation button, the panel and its heading "Presentation" and "Présentation"; the close button "Close" and "Fermer"; the Present button "Present" and "Présenter", and its tooltip while it is disabled "Add a frame to present" and "Ajoutez un cadre pour présenter"; the Transition group "Transition" and "Transition", and its choices "Animated" and "Animée", "Cut" and "Coupe franche"; the list "Slides" and "Diapositives"; the name of a row "Slide <number>: <name>, <page>" and "Diapositive <number> : <name>, <page>"; the buttons of a row "Rename <name>" and "Renommer <name>", "Move up <name>" and "Monter <name>", "Move down <name>" and "Descendre <name>", whose tooltips are "Rename" and "Renommer", "Move up" and "Monter", "Move down" and "Descendre"; the tooltip of a disabled Move up "Already the first slide" and "Déjà la première diapositive", and of a disabled Move down "Already the last slide" and "Déjà la dernière diapositive"; the rename field "Slide name" and "Nom de la diapositive"; the message of an empty presentation "No slide yet. Add a frame with the Frame tile of the palette." and "Aucune diapositive pour l'instant. Ajoutez un cadre avec la tuile Cadre de la palette."; the announcement of a reorder "“<name>” is now at position <position> of <count>" and "« <name> » est maintenant en position <position> sur <count>". The names of the frames and of the pages are content of the document and SHALL NOT be translated. Switching the language SHALL rename the button and the panel at once, the panel staying open with the same list, and SHALL NOT change the document: the transition is stored as `cut` or not at all, whatever the language.

#### Scenario: The panel follows the language
- **WHEN** the interface is in English, the panel is open on the slide "Intro" of the page "Today", and the user switches to French
- **THEN** the panel is still open, it is named "Présentation", the list is named "Diapositives", the row is named "Diapositive 1 : Intro, Today", the Present button reads "Présenter" and the choices read "Animée" and "Coupe franche"

#### Scenario: The empty presentation is written in both languages
- **WHEN** the document holds no frame and the panel is open in English and then in French
- **THEN** the message reads "No slide yet. Add a frame with the Frame tile of the palette." and then "Aucune diapositive pour l'instant. Ajoutez un cadre avec la tuile Cadre de la palette.", and the tooltip of the disabled Present button reads "Add a frame to present" and then "Ajoutez un cadre pour présenter"

#### Scenario: A reorder is announced in French
- **WHEN** the interface is in French, the sequence is "A", "B", "C" and the user presses Move up on the row "C"
- **THEN** the live region of the panel reads "« C » est maintenant en position 2 sur 3"

#### Scenario: The presentation words are in both dictionaries
- **WHEN** the keys of the English and the French dictionaries are compared
- **THEN** they are the same, and every key of the Presentation button and of the panel has a non-empty text in both
