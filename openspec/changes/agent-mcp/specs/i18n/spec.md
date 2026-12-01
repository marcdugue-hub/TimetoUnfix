# Spec Delta

## ADDED Requirements

### Requirement: The live mode is named in both languages

The system SHALL write every word of the section "Live mode" of the Agent skill dialog and of the agent badge in the language of the interface, from keys of their own, with no key shown and no empty label: "Live mode" and "Mode en direct" for the section; "Allow agents to control TimeToUnfix" and "Autoriser les agents à piloter TimeToUnfix" for the switch; "Token" and "Jeton", "Configuration" and "Configuration", "Copy" and "Copier", "Regenerate" and "Régénérer", "Disconnect" and "Déconnecter" for the fields and the buttons; "Agent connected" and "Agent connecté" for the badge. The token, the configuration and the client name of an agent are content and SHALL NOT be translated; "TimeToUnfix", "MCP" and `ttufx` are names and stay as they are. The messages that `ttufx mcp` gives an agent are in English, as the errors of `agent-commands` are.

#### Scenario: Desktop: the live mode section follows the language
- **WHEN** in the desktop app the interface is in French, the user opens the Agent skill dialog and turns the live mode on, closes it, switches to English and opens it again
- **THEN** the section is named "Mode en direct" with the switch "Autoriser les agents à piloter TimeToUnfix" and the buttons "Copier", "Régénérer" and "Copier", then "Live mode" with "Allow agents to control TimeToUnfix" and "Copy", "Regenerate" and "Copy", and the token is the same in both

#### Scenario: Desktop: the badge follows the language
- **WHEN** in the desktop app an agent named "test-agent" is connected, the interface is in French and the user switches to English
- **THEN** the badge says "Agent connecté · test-agent" then "Agent connected · test-agent"
