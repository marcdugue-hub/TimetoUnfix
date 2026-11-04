# Spec Delta

## MODIFIED Requirements

### Requirement: The Import image button opens a chooser for images

The system SHALL offer an Import image command as the button of the File group just before Export (see `icon-toolbar`), icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`). Pressing it SHALL ask the host for one or several image files and SHALL import those the host returns (see "An imported image is placed at the center of the view"). The chooser SHALL offer JPEG, PNG and SVG files (`.jpg`, `.jpeg`, `.png`, `.svg`) and SHALL allow the selection of several files at once. In the web build the host is a file input; in the desktop app it is the native open dialog of the shell (see `desktop-shell`), attached to the window that asked. A chooser that is canceled SHALL change nothing: no shape, no step, no alert, the selection and the camera as they were. The button SHALL end an open text edit session before it acts, as the other commands of the File group do, and SHALL be reachable and operable with the keyboard.

#### Scenario: The button opens a chooser that offers images
- **WHEN** the user presses the Import image button in the web build
- **THEN** a file chooser opens that accepts several files and offers JPEG, PNG and SVG images

#### Scenario: A canceled chooser changes nothing
- **WHEN** the user selects a Crew bar, presses the Import image button and cancels the chooser
- **THEN** the document holds the same shapes, the Crew bar is still selected, the history holds no new step and no alert is shown

#### Scenario: The button works with the keyboard
- **WHEN** the focus is on the Import image button and the user presses Enter
- **THEN** the chooser opens

## ADDED Requirements

### Requirement: An image is exported with its picture embedded

The system SHALL export an image (see `export`) as a shape of the document: drawn by the one function that draws an image on the board, at its place and its size, in its place in the paint order, with the picture of its asset embedded in the file as a `data:` address of the media type of the asset (`image/png`, `image/jpeg` or `image/svg+xml`). The embedded picture SHALL be the stored bytes of the asset, the ones that remain after the stripping of metadata and the sanitizing of an SVG, and no other. The file SHALL hold no blob address and no reference to the asset by name. An image whose asset the session cannot show (the placeholder of a missing asset) SHALL be exported as that placeholder. An SVG picture exported inside an SVG or a PNG file SHALL still be drawn as a picture in which no script runs and no resource loads. The export SHALL NOT change the asset, the image, the document or the file.

#### Scenario: A PNG image is embedded as a data address
- **WHEN** the user imports a PNG, moves it, and exports an SVG
- **THEN** the file holds one `image` element at the place and with the size of the image, and its `href` is a `data:image/png;base64,` address whose bytes are the bytes of the asset

#### Scenario: A JPEG image is embedded as a data address
- **WHEN** the user imports a JPEG and exports an SVG
- **THEN** the `href` of the exported picture starts with `data:image/jpeg;base64,`

#### Scenario: An SVG image is embedded and stays sanitized
- **WHEN** the user imports an SVG that holds a script and a rectangle and exports an SVG
- **THEN** the exported picture is a `data:image/svg+xml;base64,` address, and the text `script` appears nowhere in the decoded bytes

#### Scenario: Two images of one asset are two pictures
- **WHEN** the user imports the same PNG twice and exports an SVG
- **THEN** the file holds two `image` elements, each at the place of its shape

#### Scenario: An image is exported in the paint order of the board
- **WHEN** the document holds a Post-it, and an image that lies over it in the paint order
- **THEN** the picture appears in the file after the Post-it
