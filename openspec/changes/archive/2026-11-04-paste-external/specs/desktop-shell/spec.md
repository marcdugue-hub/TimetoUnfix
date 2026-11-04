# Spec Delta

## ADDED Requirements

### Requirement: The Edit menu pastes what the application did not copy

The system SHALL make the Paste command of the Edit menu paste a picture or a text that the application did not copy, as the paste shortcut does (see "Pasting what this application did not copy" in `clipboard` and "A picture on the system clipboard is pasted as an image" in `image-import`): the page SHALL receive the `paste` event with the data of the system clipboard, including the picture files it holds, so that the same rules apply in the desktop app as in the browser, and the page SHALL read no path and no file system reference to do so (see "The page is isolated from the system"). The menu SHALL stay as "The Edit commands reach the board" states it, with no new item and no native Undo or Redo. A paste from the menu with a text open for editing SHALL belong to the text, and the menu SHALL paste nothing in the laser mode. The Paste item SHALL need no selection and SHALL act on the window that has the focus only.

#### Scenario: A picture on the system clipboard is pasted from the Edit menu
- **WHEN** the system clipboard holds an image written by the shell (not a stub) and the user chooses Paste in the Edit menu
- **THEN** one image is added to the document of the focused window, with the size of the picture, and the other windows are unchanged

#### Scenario: A picture pasted from the menu is centered on the view without a pointer
- **WHEN** the pointer has not been over the board of the window, the system clipboard holds an image, and the user chooses Paste in the Edit menu
- **THEN** the center of the new image is the center of the visible board

#### Scenario: A text on the system clipboard is pasted from the Edit menu
- **WHEN** the system clipboard holds the text "Plan" and the user chooses Paste in the Edit menu
- **THEN** one free Text "Plan" is added to the document of the focused window

#### Scenario: The application's own copy still pastes shapes from the menu
- **WHEN** a Crew bar is selected, the user chooses Copy then Paste in the Edit menu
- **THEN** the document holds a second Crew bar and no free Text

#### Scenario: A paste from the menu while a text is open belongs to the text
- **WHEN** a post-it is open for editing, the system clipboard holds an image and the user chooses Paste in the Edit menu
- **THEN** no image is added to the document

#### Scenario: The page never receives a path with a pasted picture
- **WHEN** the user pastes an image from the menu and the page reads every value of the paste event
- **THEN** none of them contains a path or a folder
