# image-import Specification

## Purpose
Lets the user put images of their own on the board: the Import image button and the drop of files bring JPEG, PNG and SVG pictures in as shapes that reference an asset of the document, with a size limit, the removal of metadata and the sanitizing of SVG so that a file from anywhere is safe to display.

## Requirements

### Requirement: The Import image button opens a chooser for images

The system SHALL offer an Import image command as the last button of the Facilitation tools group of the palette, right after the Cards button (see `icon-toolbar`), and not in the File group of the top bar, with the pictogram, the accessible name and the tooltip that it had there, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`). Pressing it SHALL ask the host for one or several image files and SHALL import those the host returns (see "An imported image is placed at the center of the view"). The chooser SHALL offer JPEG, PNG and SVG files (`.jpg`, `.jpeg`, `.png`, `.svg`) and SHALL allow the selection of several files at once. In the web build the host is a file input; in the desktop app it is the native open dialog of the shell (see `desktop-shell`), attached to the window that asked. A chooser that is canceled SHALL change nothing: no shape, no step, no alert, the selection and the camera as they were. The button is a command and not a tool: pressing it SHALL arm no tool and it SHALL never be shown as pressed, as for the Legend and the Cards buttons. Its test id SHALL be `palette-import-image`. The button SHALL end an open text edit session before it acts, as any press on the palette does, and SHALL be reachable and operable with the keyboard.

#### Scenario: The button opens a chooser that offers images
- **WHEN** the user presses the Import image button in the web build
- **THEN** a file chooser opens that accepts several files and offers JPEG, PNG and SVG images

#### Scenario: A canceled chooser changes nothing
- **WHEN** the user selects a Crew bar, presses the Import image button and cancels the chooser
- **THEN** the document holds the same shapes, the Crew bar is still selected, the history holds no new step and no alert is shown

#### Scenario: The button works with the keyboard
- **WHEN** the focus is on the Import image button of the palette and the user presses Enter
- **THEN** the chooser opens

#### Scenario: The button is in the palette, after the Cards button
- **WHEN** the board is opened
- **THEN** the Import image button is the item right after the Cards button in the Facilitation tools group of the palette, the File group of the top bar holds no Import image button, and the button shows no visible text

#### Scenario: The button is a command and not a pressed tile
- **WHEN** the user arms the Crew tile and presses the Import image button
- **THEN** the chooser opens, the Import image button has no pressed state, and the Crew tile is still the only pressed tile

#### Scenario: The button ends a text edit
- **WHEN** a Post-it is open for editing with the text "Plan" and the user presses the Import image button
- **THEN** the edit is closed, the Post-it keeps "Plan" and the chooser opens

#### Scenario: Desktop: The button opens the native dialog
- **WHEN** in the desktop app the user presses the Import image button of the palette with the dialogs stubbed
- **THEN** the open dialog of the shell is shown once, attached to the window, and the files it answers become images

#### Scenario: Importing from the palette button is one undo step
- **WHEN** the user presses the Import image button, chooses a PNG, presses undo once and then redo once
- **THEN** the image is removed by the undo and brought back by the redo with the same id, and the history holds one step for the import

### Requirement: Dropping image files on the board imports them

The system SHALL import the files that the user drops on the board, by the same rules as the button: the same types, the same limits, the same refusals, the same size and cascade, and one undo step for the drop. The first image of a drop SHALL be centered on the point of the board under the pointer, and the others SHALL follow it as for the button. A drop that carries no file SHALL change nothing. A dropped file that is not a supported image SHALL be refused with the message of "Files that cannot be imported are refused", whatever its name, and a dropped `.ttufx` file SHALL NOT be opened. The drop SHALL work in the web build and in the desktop app, and the page SHALL NOT navigate to a dropped file.

#### Scenario: Dropping a PNG places it under the pointer
- **WHEN** the user drops one PNG file on the board at a given point
- **THEN** one image is added, its center is the document point under the pointer within one hundredth of a document unit, and it is the only selected shape

#### Scenario: Dropping several files cascades them
- **WHEN** the user drops a PNG and a JPEG together on the board
- **THEN** two images are added, the second 24 document units right and 24 below the first, and both are selected

#### Scenario: Dropping a text file renamed png is refused
- **WHEN** the user drops a text file named `notes.png` on the board
- **THEN** no shape is added, an alert says that the file is not a supported image, and the history holds no new step

#### Scenario: Dropping a document file does not open it
- **WHEN** the user drops a `.ttufx` file on the board
- **THEN** no window is opened, no shape is added, and an alert says that the file is not a supported image

#### Scenario: A drop without a file changes nothing
- **WHEN** the user drops a piece of text on the board
- **THEN** no shape is added, no alert is shown and the history holds no new step

### Requirement: An imported image is placed at the center of the view

The system SHALL add, for each file imported by the button, one shape of the kind `image` showing the picture of the file. The first image SHALL be centered on the center of the visible board, at every camera position and zoom level, and the next ones SHALL follow it one after the other, each 24 document units to the right and 24 below the one before. The size of an image SHALL be the natural size of its picture in document units (one pixel is one unit; for an SVG, the size its `width` and `height` give, or its `viewBox`, or 300 by 150 when it gives none), reduced when its longer side is over 400 document units so that the longer side is 400 and the ratio of the picture is kept. A picture whose longer side is 400 or less SHALL NOT be enlarged. The imported images SHALL be selected after the import and nothing else, and the import SHALL be one undo step (see `undo-redo`).

#### Scenario: The button imports a PNG
- **WHEN** the user presses the Import image button and chooses a PNG of 200 by 100 pixels
- **THEN** one image is added, 200 by 100, centered on the center of the view, and it is the only selected shape

#### Scenario: The button imports a JPEG
- **WHEN** the user presses the Import image button and chooses a JPEG of 300 by 200 pixels
- **THEN** one image is added, 300 by 200, centered on the center of the view, and it is the only selected shape

#### Scenario: The button imports an SVG
- **WHEN** the user presses the Import image button and chooses an SVG whose `width` and `height` are 120 and 80
- **THEN** one image is added, 120 by 80, centered on the center of the view, and it is the only selected shape

#### Scenario: A large picture is reduced to a longer side of 400
- **WHEN** the user imports a PNG of 800 by 400 pixels and then a PNG of 300 by 1200 pixels
- **THEN** the first image is 400 by 200 and the second is 100 by 400, each with the ratio of its picture

#### Scenario: A small picture is not enlarged
- **WHEN** the user imports a PNG of 40 by 20 pixels
- **THEN** the image is 40 by 20

#### Scenario: An SVG without a size gets 300 by 150
- **WHEN** the user imports an SVG that gives neither `width`, `height` nor `viewBox`
- **THEN** the image is 300 by 150

#### Scenario: The image is placed at the center of the view at any camera
- **WHEN** the user pans the board, zooms to 50 percent, and imports a PNG
- **THEN** the center of the image is the center of the visible board, within one hundredth of a document unit

#### Scenario: Several files are placed one after another
- **WHEN** the user chooses a PNG, a JPEG and an SVG in one import
- **THEN** three images are added, the second 24 units right and 24 below the first and the third 24 right and 24 below the second, all three are selected, and the first is centered on the center of the view

#### Scenario: An import clears the former selection
- **WHEN** a Crew bar is selected and the user imports a PNG
- **THEN** the image is the only selected shape

### Requirement: An image is a shape that references an asset

The system SHALL represent an imported picture as a shape of the kind `image` that holds the identity of one asset of the document (the SHA-256 of the stored bytes) and no picture of its own, and SHALL draw on its box the picture of that asset, whole, with the ratio of the box. The image SHALL carry no text: it does not open for text editing, and it has no label. It SHALL be hit on its whole surface and moved, selected, deleted, grouped, copied and aligned like any other shape. It SHALL be contained by the topmost container under its center, as a shape created there is (see `shape-lifecycle`), so that it follows the Turf, the Crew or the Base that holds it, and SHALL contain nothing. It SHALL cast the shadow of every element (see `shape-shadows`), the shadow of its picture: the opaque pixels of the picture cast it and a transparent part of the picture casts none. It SHALL rotate like a Post-it, by its rotation handle, about its centre (see `rotation`).

#### Scenario: The image shows its picture
- **WHEN** the user imports a PNG
- **THEN** the board draws the picture of the file in the box of the image, and the picture is loaded without an error

#### Scenario: An image has no text
- **WHEN** the user imports a PNG and double clicks the image
- **THEN** no text edit session opens and the image still has no text

#### Scenario: An image over a Turf follows it
- **WHEN** a Turf lies at the center of the view, the user imports a PNG, and then drags the Turf 100 pixels to the right
- **THEN** the image has the Turf as its parent and has moved 100 document units with it

#### Scenario: An image outside every container has no parent
- **WHEN** the user imports a PNG on an empty board
- **THEN** the image has no parent

#### Scenario: An image dragged off its Turf leaves it
- **WHEN** an image belongs to a Turf and the user drags the image outside every container
- **THEN** the image has no parent, and dragging the Turf no longer moves it

#### Scenario: An image can be deleted
- **WHEN** the user selects an imported image and presses Delete
- **THEN** the image is gone from the document and from the drawing, and nothing is selected

#### Scenario: An image casts the shadow of its picture
- **WHEN** the user imports an opaque PNG of 200 by 100 pixels on an empty board
- **THEN** the image is drawn with the shadow of every element, and the board 6 screen pixels under the middle of its bottom edge is darker than the board color

#### Scenario: A transparent part of a picture casts no shadow
- **WHEN** the user imports a PNG of 200 by 200 pixels whose left half is opaque red and whose right half is transparent, on an empty board
- **THEN** the board 6 screen pixels under the bottom edge of the opaque half is darker than the board color, and the board 6 screen pixels under the middle of the bottom edge of the transparent half, 40 pixels away from the opaque half, is the board color

#### Scenario: An image can be turned
- **WHEN** the user imports a PNG and drags its rotation handle a quarter turn clockwise around its centre
- **THEN** the image carries the angle 90, its picture is drawn turned by 90 degrees, and its centre, its size and its asset are unchanged

### Requirement: Files that cannot be imported are refused

The system SHALL refuse a file that is larger than 20 MiB (20 971 520 bytes), a file that is not a JPEG, a PNG or an SVG image whatever its name or the media type the host gives it (the content decides), a file that is one of those types but cannot be read (a truncated or damaged image, a document that is not well-formed XML), and an SVG that the sanitizer cannot make safe (see "An SVG is sanitized and drawn through an image"). The system SHALL tell the user, in an alert in the window where they asked, in the interface language, one line per refused file, naming the file and the reason: too large, not a supported image that can be read, or a SVG that cannot be made safe. A refused file SHALL add no shape and no asset to the document. The other files of the same import SHALL be imported. An import in which every file is refused SHALL change nothing else: the document, its history, its selection and its camera. The alert SHALL go away when the user imports or opens a file with success.

#### Scenario: A file over 20 MiB is refused
- **WHEN** the user chooses a PNG of 20 MiB plus one byte
- **THEN** no shape is added, an alert says that the file is too large, and the history holds no new step

#### Scenario: A text file renamed png is refused
- **WHEN** the user chooses a text file named `notes.png`
- **THEN** no shape is added, an alert says that the file is not a supported image, and the history holds no new step

#### Scenario: A GIF is refused
- **WHEN** the user chooses a GIF file named `anim.gif`
- **THEN** no shape is added and an alert says that the file is not a supported image

#### Scenario: A truncated PNG is refused
- **WHEN** the user chooses a PNG file cut after its first 20 bytes
- **THEN** no shape is added and an alert says that the file is not a supported image

#### Scenario: A PNG with a valid header and damaged pixels is refused
- **WHEN** the user chooses a PNG whose header and chunks are well formed but whose compressed pixel data are damaged so that no browser can decode it
- **THEN** no shape is added, an alert says that the file is not a supported image, and the history holds no new step

#### Scenario: A JPEG saved with a PNG name is imported by its content
- **WHEN** the user chooses a JPEG file named `photo.png`
- **THEN** one image is added and its asset has the media type `image/jpeg`

#### Scenario: A refused file does not stop the others
- **WHEN** the user chooses a PNG and a text file named `notes.png` in one import
- **THEN** one image is added, an alert names `notes.png`, and the import is one undo step

#### Scenario: A refused import leaves the session untouched
- **WHEN** a Crew bar is selected, the history holds a step, and the user chooses a text file named `notes.png`
- **THEN** the Crew bar is still selected and undo still reverts the step

#### Scenario: The alert goes away
- **WHEN** the alert of a refused image is shown and the user imports a valid PNG
- **THEN** the alert is no longer shown

#### Scenario: A refusal is written in the language of the interface
- **WHEN** the interface is in French and the user chooses a text file named `notes.png`
- **THEN** the alert is written in French and names `notes.png`

### Requirement: Metadata is stripped from every imported image

The system SHALL remove the metadata of a JPEG and of a PNG when it imports them, always, with no setting to keep it. For a JPEG it SHALL remove the segments that carry metadata (the Exif and XMP segment, the comments and the other application segments) without decoding or re-encoding the picture, so that the pixels are exactly those of the file and the segments that the picture needs to be decoded and shown with its colors (the JFIF header, the color profile, the Adobe color transform) are kept. For a PNG it SHALL drop the ancillary chunks that carry text, Exif and a date (`tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME`) and keep every other chunk, so that the pixels are exactly those of the file. The stored asset SHALL be the stripped bytes, and the identity of the asset SHALL be computed from them. A file that holds no metadata SHALL be stored byte for byte. For an SVG the comments and the `metadata` element are removed by the sanitizer (see "An SVG is sanitized and drawn through an image"). The original file SHALL NOT be kept anywhere in the document or the session.

#### Scenario: The Exif of a JPEG is gone from the saved asset
- **WHEN** the user imports a JPEG that carries an Exif segment with a GPS position and a comment segment, saves, and reads the asset in the archive
- **THEN** the asset holds no Exif or XMP segment and no comment, the GPS bytes of the file appear nowhere in it, and the compressed picture data are identical to those of the file

#### Scenario: The text chunks of a PNG are gone from the saved asset
- **WHEN** the user imports a PNG that carries a `tEXt`, an `eXIf` and a `tIME` chunk, saves, and reads the asset in the archive
- **THEN** the asset holds none of these chunks, and its `IHDR`, `IDAT` and `IEND` chunks are identical to those of the file

#### Scenario: The color profile of a JPEG is kept
- **WHEN** the user imports a JPEG that carries a color profile segment and an Exif segment
- **THEN** the stored asset keeps the color profile segment and drops the Exif segment

#### Scenario: A file without metadata is stored as it is
- **WHEN** the user imports a PNG that carries only its `IHDR`, `IDAT` and `IEND` chunks
- **THEN** the stored asset is identical to the file, byte for byte

#### Scenario: The same picture with and without metadata is one asset
- **WHEN** the user imports a JPEG with an Exif segment and then the same JPEG without it
- **THEN** the document holds two images and one asset

#### Scenario: The picture is the same after the strip
- **WHEN** the user imports a JPEG with an Exif segment
- **THEN** the image is drawn, loaded without an error, with the size of the picture

### Requirement: An SVG is sanitized and drawn through an image

The system SHALL sanitize an SVG when it imports it, before it stores it, and the stored asset SHALL be the sanitized bytes. The sanitizer SHALL keep only elements and attributes of a list of drawing elements (shapes, paths, text, groups, gradients, patterns, clip paths, masks, filters, `defs`, `symbol`, `use`, `title`, `desc` and `style`), and SHALL remove: every `script` element; every attribute that starts with `on` (an event handler); every `foreignObject`, `iframe`, `object`, `embed`, `audio`, `video`, `canvas` and `a` element and every element it does not know; the `metadata` element and the comments; every `href` or `xlink:href` that points to anything but an element of the same document (`#id`) or to a `data:` URL of a PNG, JPEG, GIF or WebP picture; and every use of `javascript:` anywhere. An element whose reference is removed SHALL be removed. A `style` element or a `style` attribute that holds an `@import`, an `expression`, a `javascript:` or a `url(` that does not point to an element of the same document SHALL make the file refused, as SHALL a document type declaration with entities or any file that is not well-formed XML. A file that the sanitizer cannot make safe SHALL be refused (see "Files that cannot be imported are refused"). The system SHALL draw an SVG image as the picture of an `img`, from a blob URL, and SHALL NOT insert the markup of an SVG in the page, so that the SVG is drawn as a picture in which no script runs and no resource loads.

#### Scenario: A script is removed
- **WHEN** the user imports an SVG that holds a `script` element and a rectangle, saves, and reads the asset in the archive
- **THEN** the image is added, the asset holds the rectangle and no `script`, and the text `script` appears nowhere in the asset

#### Scenario: An event handler is removed
- **WHEN** the user imports an SVG whose rectangle has `onload` and `onclick` attributes
- **THEN** the image is added and the stored asset holds the rectangle and no attribute that starts with `on`

#### Scenario: A foreignObject is removed
- **WHEN** the user imports an SVG that holds a `foreignObject` with HTML inside it and a circle
- **THEN** the image is added and the stored asset holds the circle and no `foreignObject`

#### Scenario: An external reference is removed
- **WHEN** the user imports an SVG that holds an `image` element whose `href` is a web address, a `use` element whose `xlink:href` is a web address, and a rectangle
- **THEN** the image is added and the stored asset holds the rectangle, no web address, and neither of the two elements

#### Scenario: A reference inside the document is kept
- **WHEN** the user imports an SVG whose rectangle is filled with `url(#gradient)` and that defines that gradient
- **THEN** the image is added and the stored asset still holds the gradient and the fill that names it

#### Scenario: A javascript address is removed
- **WHEN** the user imports an SVG whose `a` element has `href="javascript:alert(1)"`
- **THEN** the stored asset holds no `javascript:` text

#### Scenario: A style that loads an outside resource is refused
- **WHEN** the user imports an SVG whose `style` element holds `@import url(https://example.com/a.css)`
- **THEN** no shape is added and an alert says that the file cannot be made safe

#### Scenario: A style attribute with an outside url is refused
- **WHEN** the user imports an SVG with `style="fill:url(https://example.com/p.svg#a)"`
- **THEN** no shape is added and an alert says that the file cannot be made safe

#### Scenario: A document type with entities is refused
- **WHEN** the user imports an SVG that declares an entity in a document type
- **THEN** no shape is added and an alert says that the file cannot be made safe

#### Scenario: The comments and the metadata are removed
- **WHEN** the user imports an SVG with a comment and a `metadata` element that names an author
- **THEN** the stored asset holds neither the comment nor the author

#### Scenario: An SVG is drawn as a picture
- **WHEN** the user imports an SVG with a rectangle
- **THEN** the board draws it as the picture of an image element, the page holds no `svg` element of the file and no `script` element, and the picture is loaded without an error

#### Scenario: A script of the original file never runs
- **WHEN** the user imports an SVG whose script would set a flag on the page
- **THEN** the flag is not set at any time

### Requirement: The same bytes are one asset

The system SHALL store identical bytes once: importing a file whose stored bytes (after the strip or the sanitizing) are those of an asset the document already holds SHALL add an image that names that asset and SHALL NOT add a second asset. Two images of one asset SHALL be two shapes that move, resize and delete independently.

#### Scenario: The same file twice is one asset
- **WHEN** the user imports the same PNG file twice
- **THEN** the document holds two images and one asset, and they name the same identity

#### Scenario: Two different files are two assets
- **WHEN** the user imports two different PNG files
- **THEN** the document holds two images and two assets

#### Scenario: Two images of one asset are independent
- **WHEN** the user imports the same PNG twice and deletes one of the images
- **THEN** the other image is still there and still shows its picture

### Requirement: Copy, paste and duplicate keep the image

The system SHALL keep the asset of an image when the image is copied, cut, pasted or duplicated (see `clipboard`): the new image names the same asset, has the size and the ratio of the copied one, and is a shape of its own that adds no second asset to the document. A pasted image SHALL take its parent by the rules of "Pasting shapes" in `clipboard`. A fragment pasted into a window whose document does not hold the asset of an image SHALL drop that image silently: the clipboard text names the asset and does not carry its bytes, so a document that lacks the asset cannot show the image. The other shapes of the same fragment SHALL be pasted as usual, and a fragment that holds nothing but images whose asset is missing SHALL change nothing: no shape added, the selection kept, no undo step and no alert. The refusal SHALL NOT clear the clipboard.

#### Scenario: Pasting an image in the same document
- **WHEN** the user imports a PNG, copies the image and pastes it
- **THEN** the document holds two images and one asset, and the new image has the size of the first and shows the same picture

#### Scenario: Duplicating an image
- **WHEN** the user imports a PNG and presses the duplicate shortcut
- **THEN** the document holds two images and one asset, and the duplicate is the only selected shape

#### Scenario: Cutting and pasting an image
- **WHEN** the user imports a PNG, cuts it and pastes it
- **THEN** the document holds one image, it shows the picture, and the document holds one asset

#### Scenario: Pasting an image after deleting it
- **WHEN** the user imports a PNG, copies it, deletes it and pastes
- **THEN** the document holds one image that shows the picture

#### Scenario: An image is pasted into another window without its asset
- **WHEN** the user imports a PNG, copies the image, and pastes it into another window whose document has no such asset
- **THEN** no shape is added in the other window, its selection and history are unchanged, and no alert is shown

#### Scenario: The other shapes of a fragment are still pasted
- **WHEN** the user copies a Crew bar and an image together and pastes them into another window whose document has no such asset
- **THEN** the Crew bar is added, the image is not, and the paste is one undo step

#### Scenario: An image is pasted into a window that holds the same asset
- **WHEN** the user imports the same PNG in two windows, copies the image in the first and pastes it in the second
- **THEN** the second window holds two images and one asset

#### Scenario: A pasted image belongs to the Turf under its center
- **WHEN** the user copies an image and pastes it with the pointer over a Turf
- **THEN** the new image has that Turf as its parent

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

### Requirement: The placement of images serves other image kinds without changing the images

The system SHALL place the shapes of a kind that shows a picture stored as an asset (see `shape-definitions`) with the one function that places the imported images, and SHALL NOT keep a second placement path for them: the kind to create, its picture size limit, its cascade step and, when its definition has them, its banner strip, its stack rule and its grid are data of its definition (the card of `unfix-cards` is the first user). The function SHALL create the shapes of one call as one undo step, give each its parent from its own center and its place in the paint order from the layer of its kind, select them and nothing else, and ignore an item whose asset the session does not hold. The input SHALL name the layout of the call: the cascade of "An imported image is placed at the center of the view" (the default, the one of the images), a stack that shifts the whole call by the cascade step for as long as a shape of the same kind has its center on the place of the call, or a grid in rows and columns centered on the place of the call. The kind `image` SHALL keep exactly its rules: it is never stacked and never placed in a grid, a size limit of 400 document units on the longer side, a cascade of 24 for the files of one import, no strip, and the same asset pipeline (limit, content decision, removal of metadata, sanitizing, shared assets). An old log of inputs, which names no kind and no layout, SHALL replay as before.

#### Scenario: Importing the same picture twice still stacks at the center
- **WHEN** the user imports the same PNG twice with the Import image button
- **THEN** the two images have the same center, the center of the view, and the document holds one asset

#### Scenario: Importing two files still cascades them
- **WHEN** the user imports a PNG and a JPEG in one import after a card was added at the center of the view
- **THEN** the PNG is centered on the center of the view, not shifted by the card, and the JPEG is 24 units right and 24 below it

#### Scenario: An image is not stacked by a card
- **WHEN** the user adds three cards and then imports a PNG
- **THEN** the image is centered on the center of the view, not shifted by the cards, and its size is that of its picture reduced to a longer side of 400 at most

#### Scenario: A card and an image are two kinds of one pipeline
- **WHEN** the user imports a PNG, adds a card, and saves
- **THEN** the document holds one image and one card, both name an asset, the archive holds both assets, and the manifest has the format version 2

#### Scenario: A deck is one undo step like an import
- **WHEN** the user adds a deck of cards and imports a PNG, and presses the undo shortcut once
- **THEN** the PNG is gone and the whole deck is still on the board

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
