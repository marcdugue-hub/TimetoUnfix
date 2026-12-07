# Spec Delta

## ADDED Requirements

### Requirement: A page the facilitator leads to joins the page list of a guest

When the facilitator of an online board leads a guest or a reader to a page it did not share (spec `facilitation`), the page list of that participant SHALL gain the page, in the order of the document's pages, with no "..." button, and Page Up and Page Down SHALL reach it like the other shared pages.

#### Scenario: The led page takes its place in the guest's page list
- **GIVEN** a board of the pages "Today", "Target" and "Detail", a guest link sharing "Today" and "Detail", Ada leading and Bob, a guest of the link, on "Today"
- **WHEN** Ada switches to "Target"
- **THEN** Bob's page list holds "Today", "Target" and "Detail" in that order, with no "..." button

#### Scenario: Page Down reaches the led page
- **GIVEN** Bob was led to "Target", which takes its place between "Today" and "Detail" in his page list
- **WHEN** Bob chooses "Today" in his page list and presses Page Down
- **THEN** Bob's page control shows "Target"
