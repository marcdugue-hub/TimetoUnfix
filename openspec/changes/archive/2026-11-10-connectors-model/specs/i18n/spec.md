## ADDED Requirements

### Requirement: The connector is named in both languages

The system SHALL name the connector kind (see `connectors`) in the language of the interface, from the dictionaries of `src/i18n/`: "Connector" in English and "Connecteur" in French, as the tooltip and the accessible name of a connector on the board, as for every kind. The kind written in the document SHALL stay `connector` in every language.

#### Scenario: A connector on the board is named in the language
- **WHEN** a document holds a connector and the interface is in English and then in French
- **THEN** the tooltip and the accessible name of the connector are "Connector" then "Connecteur"

#### Scenario: The stored kind of a connector does not depend on the language
- **WHEN** the interface is in French and the user saves a document that holds a connector
- **THEN** the shape of the connector holds the kind `connector` in `document.json`
