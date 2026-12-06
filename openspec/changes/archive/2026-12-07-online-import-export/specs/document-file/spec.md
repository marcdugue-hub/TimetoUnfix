## ADDED Requirements

### Requirement: Saving an online board is reserved to its owners

On a page joined to an online board as an owner, Save (button and shortcut) SHALL download the current document as a `.ttufx` file with every image it shows, named after its title, and SHALL wait for the images still being fetched, at most 10 seconds; an image still missing then SHALL refuse the save with the alert "Images are still loading. Try again in a moment." and give no file. On a page joined with a guest link or a reader link, the Save and Save As buttons SHALL be disabled and the Save shortcut SHALL give no file, while still keeping the browser from showing its own dialog. Saving SHALL NOT be an undo step, as everywhere.

#### Scenario: An owner saves an online board with its images
- **GIVEN** a signed-in owner on its online board titled "Plan" holding a locked Post-it and an image
- **WHEN** the owner presses Save
- **THEN** the browser receives `Plan.ttufx`, whose `document.json` holds the locked Post-it and whose archive holds the image, and Cmd/Ctrl+Z then undoes the gesture before the save

#### Scenario: Save waits for an image still loading
- **GIVEN** a signed-in owner opening its online board holding an image whose download is held back for 2 seconds
- **WHEN** the owner presses Save at once
- **THEN** the browser receives the file after the image arrived, and its archive holds the image

#### Scenario: A guest of a link cannot save the board
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who joined with its guest link
- **WHEN** the guest page shows the Post-it and its user presses the Save shortcut
- **THEN** the Save and Save As buttons of the guest page are disabled, no file is downloaded and the browser shows no dialog

#### Scenario: A reader of a link cannot save the board
- **GIVEN** a signed-in owner on its board holding a Post-it, and a visitor who opened its reader link
- **WHEN** the reader page shows the Post-it and its user presses the Save shortcut
- **THEN** the Save and Save As buttons of the reader page are disabled and no file is downloaded
