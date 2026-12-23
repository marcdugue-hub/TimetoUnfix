# Spec Delta

## ADDED Requirements

### Requirement: The Share dialog of a board row returns the focus to its More button

When the Share dialog opened from the More menu of a board row of the documents page closes, by its close button or by Escape, the focus SHALL return to the More button of that row (the menu item that opened it no longer exists once the menu is closed).

#### Scenario: The focus returns to More when the Share dialog closes
- **GIVEN** a signed-in owner A with a board titled "Plan" on the documents page, the Share dialog of "Plan" opened from its More menu
- **WHEN** A presses Escape
- **THEN** the dialog "Share" is closed and the focus is on More of "Plan"
