## ADDED Requirements

### Requirement: A PDF is printed by the shell from the pages the page built

The system SHALL write a PDF export (see "A PDF holds the pages of its scope, drawn as the SVG export draws them" in `export`) in the desktop app from what the page gives the shell in one call, and nothing else: the list of the pages, each an SVG document as text with its width and its height in points, and a suggested file name. The shell SHALL show the native save dialog of the operating system, attached to the window that asked, with the title of the export dialog ("Export" in English, "Exporter" in French), a filter for the extension `pdf` named "PDF document" in English and "Document PDF" in French (see `i18n`), and the suggested name, in the folder of the file of the window when the window has a file. A dialog that is canceled SHALL print nothing, write nothing and change nothing. When the user chooses a path the shell SHALL print the pages, in the order of the list, into one PDF file of one page per page of the list, each page of its own width and height, with no margin, no header and no footer, the SVG drawn as it is given, its texts kept as text; and SHALL write the bytes into the chosen file, in a way that leaves a previous file of the same name intact when the write fails. A path chosen without the extension `.pdf` SHALL get it. The pages SHALL be printed in a window of the shell that is never shown, that runs no script of the document it prints, that shares no storage and no session with the windows of the application, that loads nothing but the document of the pages it prints and the `data:` addresses that the SVG holds (the fonts and the pictures the SVG needs are embedded in it, see `export`): no resource from the network, from a file or from the files of the application, that cannot navigate or open a window, and that is closed when the print has ended, whether it succeeded or failed. The print SHALL start once the fonts and the pictures of the document are loaded, so that every text is printed in its own font. The shell SHALL give the page back the name of the file written, the file name alone, never a path, a folder or a reference to the file system (see "The page is isolated from the system"); a print or a write that fails SHALL make the call fail, and the page reports it (see `export`). A PDF export SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. The shell SHALL ignore a call that does not come from its own page, and SHALL refuse, showing no dialog, printing nothing and writing nothing, a call whose list is empty or holds more than 1 000 pages, a page whose SVG is not a text or whose width or height is not a finite number greater than 0 and at most 14 400, SVG texts larger than 512 MiB (536 870 912 bytes) in all, or a suggested name that is not a file name alone ending with `.pdf`. The Content Security Policy of the page SHALL stay as it is (see "Exporting widens no policy of the page"): the print window has a policy of its own, and the page widens nothing to export a PDF.

#### Scenario: Desktop: the save dialog offers a PDF
- **WHEN** in the desktop app the title of the document is "Plan 2027", the window holds `workshop.ttufx`, and the user exports the whole drawing as a PDF, with the dialogs stubbed
- **THEN** the save dialog is shown once, attached to the window, with the title "Export", one filter named "PDF document" for the extension `pdf`, and the suggested path `Plan 2027.pdf` in the folder of `workshop.ttufx`

#### Scenario: Desktop: the French save dialog of a PDF
- **WHEN** in the desktop app the document of the window is in French and the user exports the whole drawing as a PDF
- **THEN** the save dialog has the title "Exporter" and a filter named "Document PDF"

#### Scenario: Desktop: the shell prints one page per page given
- **WHEN** the page of the desktop app calls the PDF export function with two SVG pages of 960 by 540 points, the first holding the text "First" and the second the text "Second", and the dialog answers a path
- **THEN** the file at that path begins with `%PDF-`, holds two pages of 960 by 540 points, within one point, and the text of the first page holds "First" and the text of the second holds "Second"

#### Scenario: Desktop: a PDF name without the extension gets it
- **WHEN** the user exports a PDF and the dialog answers a path whose name is `slides`
- **THEN** the file is written as `slides.pdf`

#### Scenario: Desktop: the page never receives a path from a PDF export
- **WHEN** the user exports a PDF and the page reads every value the host gave it
- **THEN** none contains the path or the folder of the file, and the name is the file name alone

#### Scenario: Desktop: the print window loads nothing from outside
- **WHEN** the page of the desktop app calls the PDF export function with an SVG page that holds an image whose address is a web address of a local test server and a style rule that imports a sheet from that server, and the dialog answers a path
- **THEN** the server receives no request, no window of the shell is shown other than the window of the application, and the file is written as a PDF of one page

#### Scenario: Desktop: a PDF that cannot be written is reported
- **WHEN** in the desktop app the user exports a PDF and the dialog answers a path in a folder that does not exist
- **THEN** an alert written in the language of the interface says that the file could not be written, the Export dialog is closed, no window of the shell is left open other than the window of the application, and the document is as it was

#### Scenario: Desktop: a PDF export is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx`, the user exports a PDF, and the native dialog answers a path whose name is `plan.pdf`
- **THEN** the window is still named `plan.ttufx`, its title shows no dot, a Save writes into `plan.ttufx`, and the recent files hold no `plan.pdf`

#### Scenario: Desktop: a PDF export reports no policy violation
- **WHEN** in the desktop app the user exports, as a PDF, a page with a Post-it in the font Lora and an imported image
- **THEN** a PDF file is written, the page reports no policy violation, and the Content Security Policy of the page is the one it had before the export

#### Scenario: A malformed PDF export is refused
- **WHEN** the page calls the PDF export function with an empty list, with a page whose SVG is a number, with a width of 0, of -5, of 20 000 or not a number, with a suggested name that holds a folder or that ends with `.svg`
- **THEN** each call fails, no dialog is shown and no file is written

#### Scenario: The sender of a PDF export is checked
- **WHEN** a frame that is not the page of the application calls the PDF export function
- **THEN** the call is ignored, no dialog is shown and no file is written
