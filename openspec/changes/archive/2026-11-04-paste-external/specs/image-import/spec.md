# Spec Delta

## ADDED Requirements

### Requirement: A picture on the system clipboard is pasted as an image

The system SHALL import the pictures that the system clipboard holds when the user presses Cmd+V on macOS or Ctrl+V elsewhere (or chooses Paste in the Edit menu of the desktop app), if the clipboard does not hold a copy of this application (which keeps priority, see "Pasting what this application did not copy" in `clipboard`). A picture is a file of the clipboard whose declared media type is an image (a screenshot, an image copied from a browser, an image file copied in the file manager); a file of another type is not a picture and SHALL be ignored, and a clipboard that holds pictures and a text SHALL paste the pictures, not the text. The pictures SHALL go through **exactly the pipeline of the Import image button and of the drop**: the same limit of 20 MiB, checked before the bytes are read when the page knows the size; the same decision by the content and not by the declared type or name; the same refusals, with the same alert, one line per refused picture naming it (a picture that has no name is named "image"); the same removal of metadata of a JPEG and of a PNG; the same sanitizing of an SVG; the same size, reduced to a longer side of 400 document units; the same shared asset for identical bytes; the same parent and the same position in the paint order; the same selection of the imported images and nothing else; and one undo step for the paste (see `undo-redo`). The placement differs in one point: the first picture SHALL be centered on the point under the pointer, on the last point where the pointer was over the board, or on the center of the visible board if the pointer has not been over it, as a paste of shapes is, and the next ones follow it 24 document units right and 24 below the one before. Pasting does not remember a place: pasting a picture again at the same place adds an image at the same place, over the first. While a shape is open for editing a paste belongs to the text, and in the laser mode nothing is pasted (see "Pasting what this application did not copy" in `clipboard`). A clipboard whose pictures are all refused SHALL change nothing else: the document, its history, its selection and its camera.

#### Scenario: A pasted PNG is placed under the pointer
- **WHEN** the clipboard holds a PNG file of 200 by 100 pixels and the user moves the pointer over an empty place of the board and presses the paste shortcut
- **THEN** one image 200 by 100 is added, its center is the document point under the pointer within one hundredth of a document unit, at any zoom level, and it is the only selected shape

#### Scenario: A pasted picture without a pointer on the board is centered on the view
- **WHEN** the board is panned and zoomed to 50 percent, the pointer has not been over the board, and the user pastes a PNG
- **THEN** the center of the new image is the center of the visible board, within one hundredth of a document unit

#### Scenario: A pasted JPEG is imported
- **WHEN** the clipboard holds a JPEG file of 300 by 200 pixels and the user pastes
- **THEN** one image 300 by 200 is added and its asset has the media type `image/jpeg`

#### Scenario: A pasted large picture is reduced like an imported one
- **WHEN** the clipboard holds a PNG of 800 by 400 pixels and the user pastes
- **THEN** the image is 400 by 200

#### Scenario: The Exif of a pasted JPEG is stripped
- **WHEN** the clipboard holds a JPEG that carries an Exif segment with a GPS position, the user pastes, saves, and reads the asset in the archive
- **THEN** the asset holds no Exif segment and the GPS bytes of the file appear nowhere in it, as for an imported JPEG

#### Scenario: A pasted picture is decided by its content
- **WHEN** the clipboard holds a text file declared as `image/png` and the user pastes
- **THEN** no shape is added and an alert says that the file is not a supported image

#### Scenario: A pasted picture over 20 MiB shows a message
- **WHEN** the clipboard holds a PNG file of 20 MiB plus one byte and the user pastes
- **THEN** no shape is added, an alert says that the file is too large, and the history holds no new step

#### Scenario: A pasted GIF is refused
- **WHEN** the clipboard holds a GIF file declared as `image/gif` and the user pastes
- **THEN** no shape is added and an alert says that the file is not a supported image

#### Scenario: A refused pasted picture leaves the session untouched
- **WHEN** a Crew bar is selected, the history holds a step, the clipboard holds a damaged PNG, and the user pastes
- **THEN** the Crew bar is still selected and undo still reverts the step

#### Scenario: Several pasted pictures are placed one after another
- **WHEN** the clipboard holds a PNG and a JPEG and the user pastes with the pointer over the board
- **THEN** two images are added, the first centered under the pointer and the second 24 units right and 24 below it, and both are selected

#### Scenario: A picture comes before a text
- **WHEN** the clipboard holds a PNG file and the text "Capture d'écran" and the user pastes
- **THEN** one image is added and no free Text is added

#### Scenario: A file that is not a picture is not pasted as one
- **WHEN** the clipboard holds a PDF file and the text "rapport.pdf" and the user pastes
- **THEN** no image is added and a free Text "rapport.pdf" is added

#### Scenario: A pasted picture belongs to the Turf under its center
- **WHEN** the user pastes a PNG with the pointer over a Turf
- **THEN** the new image has that Turf as its parent

#### Scenario: The alert of a refused pasted picture goes away
- **WHEN** the alert of a refused pasted picture is shown and the user pastes a valid PNG
- **THEN** the alert is no longer shown

#### Scenario: A pasted picture while a text is open belongs to the text
- **WHEN** a post-it is open for editing, the clipboard holds a PNG file and the user pastes
- **THEN** no image is added to the document

#### Scenario: Pasting the same picture twice stacks two images over one asset
- **WHEN** the clipboard holds a PNG file and the user pastes twice with the pointer resting on the same point
- **THEN** the document holds two images centered on that point and one asset
