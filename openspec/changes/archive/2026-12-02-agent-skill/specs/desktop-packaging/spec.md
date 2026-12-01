# Spec Delta

## ADDED Requirements

### Requirement: The package carries the agent skill

The system SHALL ship the skill of `agent-skill` in the package of every system, as the resource folder `skill/timetounfix/`, a copy of `agent/skill/timetounfix/` of the repository at the version of the package, so that the skill an app installs always matches that app.

#### Scenario: The package holds the agent skill
- **WHEN** the packaged smoke lists the resources of the packaged app while it runs
- **THEN** they hold `skill/timetounfix/SKILL.md`, byte-identical to `agent/skill/timetounfix/SKILL.md` of the repository, `skill/timetounfix/references/unfix-modelling.md` and the six recipes of `skill/timetounfix/recipes/`
