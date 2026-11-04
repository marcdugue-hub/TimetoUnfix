# Spec Delta

## ADDED Requirements

### Requirement: Import image uses the native open dialog of the shell

The system SHALL show, for the Import image command (see `image-import`), the native open dialog of the operating system, attached to the window that asked, with a filter for the extensions `jpg`, `jpeg`, `png` and `svg` and with the selection of several files allowed. The shell SHALL read the chosen files itself and SHALL give the page, for each, its name (the file name alone) and its bytes, and nothing else: no path, no folder, no reference to the file system, as for Open (see "The page is isolated from the system"). The shell SHALL NOT read into memory a file larger than 20 MiB (20 971 520 bytes): for such a file it SHALL give the page the name and the information that the file is too large, so that the page refuses it with its message. A file that cannot be read when the shell opens it SHALL be reported to the page as a file that cannot be read, and SHALL NOT stop the other files of the same selection. A dialog that is canceled SHALL change nothing. The shell SHALL ignore a call to this function that does not come from its own page.

#### Scenario: The dialog offers images and several files
- **WHEN** the user presses the Import image button with the dialogs stubbed
- **THEN** the open dialog is shown once, attached to the window, with a filter for `jpg`, `jpeg`, `png` and `svg`, and it allows several files to be chosen

#### Scenario: The chosen files become images
- **WHEN** the user presses the Import image button and the dialog answers the paths of a PNG and a JPEG
- **THEN** two images are added to the document of the window that asked and the other windows are unchanged

#### Scenario: A canceled dialog changes nothing
- **WHEN** the user presses the Import image button and cancels the dialog
- **THEN** no shape is added, the history holds no new step and no alert is shown

#### Scenario: The page never receives a path
- **WHEN** the user imports a PNG through the dialog and the page reads every value it was given
- **THEN** none contains the path or the folder of the file: the name is the file name alone

#### Scenario: A file over 20 MiB is not read into the page
- **WHEN** the dialog answers the path of a file of 20 MiB plus one byte
- **THEN** the page is given the name of the file and the information that it is too large, and no bytes of the file, and an alert says that the file is too large

#### Scenario: A file that cannot be read is reported
- **WHEN** the dialog answers a path that no longer exists
- **THEN** an alert says that the file is not a supported image that can be read, and no shape is added

#### Scenario: A malformed call is ignored
- **WHEN** the page calls the import function with arguments of the wrong kind
- **THEN** the call fails or does nothing, and no dialog is shown

### Requirement: The page may show images from its own blobs and from nowhere else

The system SHALL allow the page of the desktop app to load an image from a `blob:` address that the page itself created, so that an imported picture can be drawn, and SHALL NOT widen the Content Security Policy in any other way: images from a web address, from a `data:` address and from a file stay blocked, as does every other kind of resource that the policy blocks today. An imported SVG SHALL be shown as an image under this policy, and SHALL NOT be able to load a resource of its own.

#### Scenario: An imported picture is drawn under the policy
- **WHEN** the user imports a PNG and an SVG in the desktop app
- **THEN** both pictures are loaded and drawn, and the page reports no policy violation

#### Scenario: Other image sources stay blocked
- **WHEN** the page tries to load an image from a web address, from a `data:` address and from a `file:` address
- **THEN** none of the three loads and each is reported as a policy violation

#### Scenario: The policy is widened for images only
- **WHEN** the Content Security Policy of the page is read
- **THEN** its image directive lists `'self'` and `blob:` and every other directive is as it was before this change
