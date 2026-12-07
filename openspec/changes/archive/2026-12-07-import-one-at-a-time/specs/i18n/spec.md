## ADDED Requirements

### Requirement: The refusal of an import while another runs is named in both languages

The reason of an import refused because another import of the same owner runs (spec `documents-page`, "An owner runs one import at a time") SHALL speak the language of the browser, like the other import refusals: "an import is already running; wait for it to finish." in English and "un import est déjà en cours ; attendez qu'il se termine." in French, after the name of the file, which is content and SHALL NOT be translated. Both dictionaries SHALL hold its key.

#### Scenario: The refusal of an import while another runs is written in French
- **GIVEN** a browser whose language is `fr-FR`, a signed-in owner A on the documents page, and an import of A whose body is only half sent
- **WHEN** A presses Importer un tableau and chooses a valid `plan.ttufx`
- **THEN** the page shows "plan.ttufx n'a pas pu être importé : un import est déjà en cours ; attendez qu'il se termine."

#### Scenario: The words of the refusal of an import while another runs are in both dictionaries
- **WHEN** the English and French dictionaries are read
- **THEN** both hold the key of this reason, "an import is already running; wait for it to finish." in English and "un import est déjà en cours ; attendez qu'il se termine." in French
