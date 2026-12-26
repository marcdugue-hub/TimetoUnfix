## MODIFIED Requirements

### Requirement: The lock is named in both languages

The system SHALL name the lock in the language of the interface: the button of the shape toolbar and the item of the context menu "Lock" and "Unlock" in English, "Verrouiller" and "Déverrouiller" in French, as accessible names, tooltips and labels; the padlock drawn on a locked element "Locked" and "Verrouillé"; and the row of the Help dialog "Lock or unlock" and "Verrouiller ou déverrouiller". The keys of the shortcut SHALL be written the same in both languages. Switching the language SHALL rename them at once and SHALL NOT change the document; the document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The lock is named in French
- **WHEN** the interface is in French, a Post-it is locked, and the user right clicks it
- **THEN** the ninth item of the menu, the one after Mettre à l'arrière-plan, reads "Déverrouiller" and the padlock of the Post-it is named "Verrouillé"

#### Scenario: The lock is named in English
- **WHEN** the interface is in English and the user selects a Platform Crew
- **THEN** the lock button of its toolbar is named "Lock", and after a press it is named "Unlock"

## ADDED Requirements

### Requirement: The items of the context menus are named in both languages

The system SHALL write the items the menus of `stacking-order` gain in the language of the document, as the rest of the menu: Cut, Copy, Paste, Duplicate, Delete, Select all, Fit to content and Zoom to 100 % in English; Couper, Copier, Coller, Dupliquer, Supprimer, Tout sélectionner, Ajuster au contenu and Zoom à 100 % in French, the words of the Help table and of the zoom menu. The shortcuts SHALL be written the same in both languages.

#### Scenario: The menu of the selection is labelled in French
- **WHEN** the language of the document is French and the user right clicks a selected Post-it
- **THEN** the menu reads Couper, Copier, Coller, Dupliquer, then the four stacking items, Verrouiller and Supprimer, in that order

#### Scenario: The board menu is labelled in French
- **WHEN** the language of the document is French and the user right clicks an empty place of the board
- **THEN** the menu reads Coller, Tout sélectionner, Ajuster au contenu and Zoom à 100 %, in that order

#### Scenario: The board menu is labelled in English
- **WHEN** the language of the document is English and the user right clicks an empty place of the board
- **THEN** the menu reads Paste, Select all, Fit to content and Zoom to 100 %, in that order

### Requirement: The notice of a refused clipboard is translated

The system SHALL write the notice of a refused read of the clipboard (see `clipboard`, "A refused read of the clipboard shows a notice") in the language of the interface: "The browser does not let the page read the clipboard: paste with Ctrl+V." in English and "Le navigateur ne laisse pas la page lire le presse-papiers : collez avec Ctrl+V." in French, with Cmd+V in place of Ctrl+V on macOS.

#### Scenario: The notice of a refused clipboard is in French
- **WHEN** the language of the interface is French, the browser refuses the page the reading of the clipboard on a system other than macOS, and the user chooses Paste in the board menu
- **THEN** the alert reads "Le navigateur ne laisse pas la page lire le presse-papiers : collez avec Ctrl+V."
