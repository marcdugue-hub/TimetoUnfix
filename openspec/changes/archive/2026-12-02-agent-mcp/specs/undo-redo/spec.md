# Spec Delta

## ADDED Requirements

### Requirement: A command of an agent is one undo step in its window

A command that an agent applies through the live mode of `agent-mcp` SHALL be one undo step in the history of the window it targets, as "A command is one undo step" says, and SHALL take its place in that history among the user's gestures in the order they happened: undo and redo in that window SHALL take back and give again the agent's steps and the user's alike, one at a time. A run of several commands SHALL be as many steps as commands that changed the document. A command of an agent SHALL clear the redo stack as a gesture does, and SHALL change no other window.

#### Scenario: Desktop: undo removes the agent's Base in one step
- **WHEN** an agent creates the Base "Acme" holding two Crews with `apply_commands` in the front window, and the user presses Cmd/Ctrl+Z once
- **THEN** the window draws neither the Base nor the Crews, the history holds one step to redo, and Cmd/Ctrl+Shift+Z draws them again with the same ids

#### Scenario: Desktop: the agent's commands and the user's gestures interleave
- **WHEN** the user creates a Post-it from the palette, an agent creates a Base with `apply_commands`, the user moves the Post-it, and the user presses Cmd/Ctrl+Z three times
- **THEN** the first undo puts the Post-it back, the second removes the Base and the third removes the Post-it, and three redos give back the Post-it, the Base and the move in that order

#### Scenario: Desktop: a run of two commands is two steps
- **WHEN** an agent sends in one `apply_commands` a command that creates a Base and a command that creates a Post-it, and the user presses Cmd/Ctrl+Z once
- **THEN** the Post-it is gone and the Base is still drawn

#### Scenario: Desktop: an agent's command clears the redo stack
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, an agent creates a Base, and the user presses Cmd/Ctrl+Shift+Z
- **THEN** the Post-it does not come back and the Base is still drawn
