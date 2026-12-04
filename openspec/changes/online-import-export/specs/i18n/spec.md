## ADDED Requirements

### Requirement: Import and download are named in both languages

The Import a board and Download buttons and the import refusals of the documents page (spec `documents-page`) SHALL speak the language of the browser, like the rest of the page; the alert of a save waiting for images (spec `document-file`) SHALL follow the language of the interface. The name of a file is content and SHALL NOT be translated. Both dictionaries SHALL hold their keys.

#### Scenario: Import and download are written in English
- **GIVEN** a browser whose language is `en-US` and a signed-in owner with a board titled "Plan"
- **WHEN** it opens the documents page and imports a file `notes.ttufx` that is not an archive
- **THEN** the page reads the buttons "Import a board" and "Download", and the message "notes.ttufx could not be imported: it is not a valid TimeToUnfix file."

#### Scenario: Import and download are written in French
- **GIVEN** a browser whose language is `fr-FR` and a signed-in owner with a board titled "Plan"
- **WHEN** it opens the documents page and imports a file `notes.ttufx` that is not an archive
- **THEN** the page reads the buttons "Importer un tableau" and "Télécharger", and the message "notes.ttufx n'a pas pu être importé : ce n'est pas un fichier TimeToUnfix valide."

#### Scenario: Every import refusal is named in both languages
- **WHEN** a signed-in owner imports, in an `en-US` browser and in an `fr-FR` browser, a file of a newer format, a file beyond the quota, a file with a refused image and a file the server refuses as too large (`too-large` or `too-large-unpacked`)
- **THEN** the page reads "<file> could not be imported: it was made by a newer version of TimeToUnfix.", "<file> could not be imported: your storage quota is full." and "<file> could not be imported: one of its images is not accepted." and "<file> could not be imported: it is too large.", and then "<file> n'a pas pu être importé : il a été créé par une version plus récente de TimeToUnfix.", "<file> n'a pas pu être importé : votre quota de stockage est plein." and "<file> n'a pas pu être importé : une de ses images n'est pas acceptée." et "<file> n'a pas pu être importé : il est trop volumineux."

#### Scenario: The import and download words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the import, the download and the save waiting for images is in both
