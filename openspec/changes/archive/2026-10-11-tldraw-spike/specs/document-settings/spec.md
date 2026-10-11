# Spec Delta

## Purpose

Defines a document-level options menu. Its first option lets the user switch the Base non-overlap rule off for the document, because a practitioner may want to draw an overlap on purpose (B3 in `unfix/17-regles-implicites.md`).

## ADDED Requirements

### Requirement: Document settings menu

The system SHALL offer a document settings menu reachable from the editor window, listing the options that belong to the document.

#### Scenario: Open the settings menu
- **WHEN** the user opens the document settings menu
- **THEN** the menu is displayed and shows the Base non-overlap option

### Requirement: Base non-overlap switch

The system SHALL let the user enable or disable the Base non-overlap rule for the document. The rule SHALL be enabled by default. The setting SHALL belong to the document: it SHALL be kept when the document is reopened.

#### Scenario: Enabled by default
- **WHEN** the user opens a new document and opens the document settings menu
- **THEN** the Base non-overlap option is enabled

#### Scenario: Disabled allows overlap
- **WHEN** the user disables the option and drags Base A over Base B
- **THEN** Base A follows the pointer and the two Bases overlap

#### Scenario: Re-enabling moves nothing
- **WHEN** two Bases overlap, the user enables the option, and nothing else is changed
- **THEN** both Bases keep their positions

#### Scenario: Re-enabled rule applies to later gestures
- **WHEN** the user re-enables the option and then drags a non-overlapping Base toward another Base
- **THEN** the dragged Base stops at contact

#### Scenario: Setting is kept when the document is reopened
- **WHEN** the user disables the option and reopens the same document
- **THEN** the option is still disabled

### Requirement: Setting changes are not undoable

Changing a document setting SHALL NOT be recorded as a step of the undo history.

#### Scenario: Undo does not revert the setting
- **WHEN** the user moves a shape, disables the Base non-overlap option, and presses undo once
- **THEN** the move is reverted and the option is still disabled
