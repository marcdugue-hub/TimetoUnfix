## ADDED Requirements

### Requirement: The Tools dialog screens are declared

The declared screens SHALL include `page-tools-dialog` (the Tools dialog of the current page of a local document open over the page list, the Diagram switch of the Owner column and the Common switch of the Participants column off, the palette behind it without the Shapes group, in English), `page-tools-dialog-fr` (the same screen in French) and `page-tools-guest` (online, the page of a guest whose page hides the unFIX family in its Participants column, its page list open with no "..." button and no row "Create a new page", in English), the last one also captured with the example theme.

#### Scenario: The Tools dialog screens are declared
- **GIVEN** the branch `change/page-tool-sets` and a built page
- **WHEN** `npm run screenshots -- page-tools-dialog page-tools-dialog-fr page-tools-guest` runs
- **THEN** it exits with the status 0, and the folder of the change holds `page-tools-dialog.png`, `page-tools-dialog-fr.png`, `page-tools-guest.png` and `page-tools-guest--themed.png`
