## ADDED Requirements

### Requirement: An image added to an online document is sent to the server first

In a page joined to an online board, the system SHALL send every picture it takes in (Import image button, drop, paste of a picture, card) to the server after the local checks and SHALL place its shape only once the server accepted it under the same id. The placement keeps every rule of the local import: one undo step, the cascade, the selection. A page that is not online SHALL send nothing.

#### Scenario: An imported PNG appears on the other participant's page
- **GIVEN** two owners on the same online board
- **WHEN** the first presses the Import image button and chooses a PNG of 200 by 100 pixels
- **THEN** the second page shows an image 200 by 100 with the same id and position, its picture loaded without an error

#### Scenario: A guest's image appears on the owner's page
- **GIVEN** an owner and a guest on the same online board
- **WHEN** the guest drops a JPEG on the board
- **THEN** the owner's page shows the image with its picture loaded without an error

#### Scenario: An SVG reaches the other page sanitized
- **GIVEN** two owners on the same online board
- **WHEN** the first imports an SVG that holds a `script` element and a rectangle
- **THEN** the second page shows the image, the page holds no `script` element of the file, and the bytes the second page holds for the asset contain no `script`

#### Scenario: Importing in an online document is one undo step
- **GIVEN** two owners on the same online board
- **WHEN** the first imports a PNG, presses undo once and then redo once
- **THEN** the image is gone from both pages after the undo, back on both with the same id after the redo, and the second page shows its picture

#### Scenario: A page that is not online sends no image
- **WHEN** the user of a local board imports a PNG
- **THEN** the image is added and the page made no request to a media address

### Requirement: An image the server refuses is not placed

The system SHALL treat an image the server refuses, or that cannot reach it, as a refused file of the import (see "Files that cannot be imported are refused"): no shape, no step, a line of the alert naming the file and the reason (too large, not a supported image, cannot be made safe, quota full, server disk full, not allowed, not sent), and the other files of the import placed.

#### Scenario: An image beyond the quota shows a message
- **GIVEN** an owner on an online board of a server whose admin quota is smaller than a chosen PNG
- **WHEN** the owner imports that PNG
- **THEN** no shape is added on either page, an alert names the file and says that the storage space of the board is full, and the history holds no new step

#### Scenario: An image under the minimum free disk shows a message
- **GIVEN** an owner on an online board of a server whose minimum free disk is larger than its free space
- **WHEN** the owner imports a PNG
- **THEN** no shape is added and an alert names the file and says that the server has no space left for images

#### Scenario: An image that cannot be sent shows a message
- **GIVEN** an owner on an online board, and the upload address of the server unreachable
- **WHEN** the owner imports a PNG
- **THEN** no shape is added and an alert names the file and says that the image could not be sent to the server

#### Scenario: A reader cannot add an image
- **GIVEN** an owner and a reader on the same online board
- **WHEN** the reader imports a PNG
- **THEN** no shape is added on either page and the reader's alert says that images cannot be added to this board

#### Scenario: A refused image does not stop the others
- **GIVEN** an owner on an online board of a server whose admin quota holds one chosen PNG and not a second, larger one
- **WHEN** the owner imports the two PNG files in one import
- **THEN** the first is added on both pages, the alert names the second, and the import is one undo step
