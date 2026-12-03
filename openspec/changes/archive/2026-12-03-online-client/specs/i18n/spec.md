# Spec Delta

## ADDED Requirements

### Requirement: The reconnection banner is named in both languages

The system SHALL write the banner of an online page whose connection is lost (spec `online-client`) in the language of the interface: "Reconnecting…" in English and "Reconnexion…" in French. Switching the language SHALL rename it at once; the document SHALL hold none of these words (see "The document holds no interface text").

#### Scenario: The banner is named in French
- **GIVEN** a participant on an online board whose interface is in French
- **WHEN** its connection to the server is lost
- **THEN** its page shows the banner "Reconnexion…"
