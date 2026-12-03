# Spec Delta

## ADDED Requirements

### Requirement: The sign-in screens are named in both languages

The sign-in screen, the refusal screen and the screen of a board of another owner (spec `owner-auth`) come before any document, so they SHALL speak the language of the browser: French when its first language starts with `fr`, English otherwise. Their texts are those of the scenarios below; both dictionaries SHALL hold their keys. Provider names (Google, Microsoft) SHALL NOT be translated.

#### Scenario: The sign-in screen is written in English
- **GIVEN** a browser whose language is `en-US`
- **WHEN** a visitor without a session opens an online board as owner
- **THEN** the screen reads "Sign in to open this board" with the buttons "Sign in with Google" and "Sign in with Microsoft"

#### Scenario: The sign-in screen is written in French
- **GIVEN** a browser whose language is `fr-FR`
- **WHEN** a visitor without a session opens an online board as owner
- **THEN** the screen reads "Connectez-vous pour ouvrir ce tableau" with the buttons "Se connecter avec Google" and "Se connecter avec Microsoft"

#### Scenario: The refusal screen is written in both languages
- **WHEN** an address outside the whitelist signs in, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This account is not an owner of this server. Ask its administrator, or sign in with another account." and then "Ce compte n'est pas propriétaire sur ce serveur. Demandez à son administrateur, ou connectez-vous avec un autre compte."

#### Scenario: The screen of another owner's board is written in both languages
- **WHEN** a signed-in owner opens the board of another owner, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "This board belongs to another owner." and then "Ce tableau appartient à un autre propriétaire."

#### Scenario: The screen of too many boards is written in both languages
- **WHEN** a signed-in owner beyond its number of documents opens a new board, once in an `en-US` browser and once in a `fr-FR` browser
- **THEN** the screen reads "Your account cannot create more boards." and then "Votre compte ne peut pas créer plus de tableaux."

#### Scenario: The sign-in words are in both dictionaries
- **WHEN** the English and French dictionaries are compared
- **THEN** every key of the sign-in screens and of the account menu is in both

### Requirement: The account menu is named in both languages

The account button and its menu on an online board (spec `owner-auth`) SHALL follow the language of the interface like the other controls of the top bar: the button is named "Account: <name>" / "Compte : <name>", the field "Display name" / "Nom affiché" and the button "Sign out" / "Se déconnecter". The display name is content and SHALL NOT be translated.

#### Scenario: The account menu follows the language
- **GIVEN** a signed-in owner named "Ada" on its online board in English
- **WHEN** it switches the document to French and opens the account menu
- **THEN** the button is named "Compte : Ada", the field "Nom affiché" and the button "Se déconnecter"
