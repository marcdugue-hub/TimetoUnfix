## MODIFIED Requirements

### Requirement: The privacy page is written in both languages

The privacy page (spec `privacy`) and its "Privacy" links SHALL speak the language of the browser, French for a French browser and English otherwise, like the documents page: its title, its sections and their texts (the retention of each kind of data and what the data is used for included), the number of days, and the country of the server, named in that language. Both dictionaries SHALL hold their keys.

#### Scenario: The privacy page is written in English
- **GIVEN** a browser whose language is `en-US`, and a server configured with `privacy_country = "DE"`, a trash of 30 days and versions of 7 days
- **WHEN** a visitor opens `/privacy`
- **THEN** the page reads the title "Privacy", the sections "What is stored", "What it is used for", "Where", "How long", "Backups", "Cookies", "Deleting your data" and "Contact", the country "Germany", "30 days" and "7 days"

#### Scenario: The privacy page is written in French
- **GIVEN** a browser whose language is `fr-FR`, and a server configured with `privacy_country = "DE"`, a trash of 30 days and versions of 7 days, and neither `privacy_contact` nor `log_retention_days`
- **WHEN** a visitor opens `/privacy`
- **THEN** the page reads the title "Confidentialité", the sections "Ce qui est conservé", "À quoi elles servent", "Où", "Combien de temps", "Sauvegardes", "Cookies", "Supprimer vos données" and "Contact", the country "Allemagne", "30 jours", "7 jours", "Ce serveur n'indique aucun contact." and "L'hébergeur de ce serveur décide combien de temps il les garde."

#### Scenario: The privacy link follows the language
- **GIVEN** a browser whose language is `fr-FR`
- **WHEN** a visitor without a session opens the sign-in screen of a board
- **THEN** the screen shows the link "Confidentialité"

#### Scenario: The privacy words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the privacy page and its link is in both, non-empty

#### Scenario: The purpose of the data is written in French
- **GIVEN** a browser whose language is `fr-FR`
- **WHEN** a visitor opens `/privacy`
- **THEN** the section "À quoi elles servent" reads "Les données servent uniquement à faire fonctionner l'application : la connexion, la conservation et le partage des tableaux, et la collaboration en direct." and "Aucun usage commercial, aucune publicité, aucune vente ni transmission à des tiers, aucun pistage ni mesure d'audience."

### Requirement: The account deletion is written in both languages

The Account section of the documents page, the confirmation dialog of the deletion (its note on signing in again and the message of a refused re-authentication included) and the message after it (spec `documents-page`) SHALL speak the language of the browser. Both dictionaries SHALL hold their keys.

#### Scenario: The account deletion is written in English
- **GIVEN** a browser whose language is `en-US` and a signed-in owner on the documents page
- **WHEN** it presses "Delete my account"
- **THEN** the page reads the section "Account", the dialog title "Delete your account?", the buttons "Cancel" and "Delete my account"

#### Scenario: The account deletion is written in French
- **GIVEN** a browser whose language is `fr-FR` and a signed-in owner on the documents page
- **WHEN** it presses "Supprimer mon compte", then "Supprimer mon compte" in the dialog
- **THEN** the page read the section "Compte", the dialog title "Supprimer votre compte ?" and the button "Annuler", and then shows the sign-in screen with "Votre compte a été supprimé."

#### Scenario: The account deletion words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the Account section, the dialog, its refusal, its note on signing in again, the message of a refused re-authentication and the message after the deletion is in both, non-empty

#### Scenario: The re-authentication messages are written in French
- **WHEN** the French dictionary is read
- **THEN** the note of the dialog reads "Vous devrez peut-être vous reconnecter pour confirmer." and the message of a refused re-authentication "Votre connexion n'a pas pu être confirmée. Votre compte n'a pas été supprimé."
