## ADDED Requirements

### Requirement: The product name is not translated

The system SHALL write the name of the product, **TimeToUnfix**, the same way in French and in
English, wherever the interface or the shell shows it: the title of the page, the line of the
version and the credits of the Help dialog, the menu of the application, the title of a window,
and the name of the document type in the file chooser. The name SHALL NOT be a key of a
dictionary that differs between the two languages, and a switch of language SHALL NOT change it.
The accessible name of the board SHALL NOT carry the old product name: it SHALL read `unFIX diagram`
in English and `Tableau unFIX` in French (the word "unFIX" names the organization model and stays,
see "unFIX terms are not translated").

#### Scenario: The name is the same in both languages
- **WHEN** the interface is in French and the user opens the Help dialog on the Licenses and credits tab, closes it, switches to English and opens it again
- **THEN** the first credit and the line of the version name `TimeToUnfix` both times, and the title of the page is `TimeToUnfix` both times

#### Scenario: The board is named without the old product name
- **WHEN** the interface is in English and then in French
- **THEN** the accessible name of the board is `unFIX diagram` and then `Tableau unFIX`
