## ADDED Requirements

### Requirement: Inserting a template page is one undo step

Choosing a template in the Templates menu (spec `page-template-use`) SHALL record one undo step, however many shapes and images the template holds. Undo SHALL remove the inserted page with all its content and make current the page that was current before; redo SHALL bring the page back at the end of the list, current, with the same page, shape and group ids. A refused insertion SHALL record no step and SHALL NOT clear the redo stack.

#### Scenario: Undo removes the inserted page and redo brings it back
- **GIVEN** a signed-in owner A on its online board of one page "Today", and a server whose catalogue holds `team-start`, one page "Teams" holding a Base and a Post-it
- **WHEN** A chooses "Team start" in the Templates menu, presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** after the undo the page list holds "Today" alone and "Today" is current; after the redo it holds "Today" then "Teams", "Teams" is current with its Base and Post-it under the same ids as after the insertion, and one more Cmd/Ctrl+Z removes "Teams" again
