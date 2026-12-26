# personal-templates Specification

## Purpose

The personal templates of a signed-in owner on an online server: one-page templates it makes by exporting a page of a board or from scratch, keeps under its account apart from the server catalogue, edits in a single-page editor and erases with its account.

## Requirements

### Requirement: Personal templates take their caps from the configuration

The configuration file SHALL accept `max_personal_templates` (templates per owner, default 100) and `max_personal_template_bytes` (bytes of one template file, default 5 242 880). The server SHALL refuse to start when either is 0, with an error naming the field. The example configuration and the deployment example SHALL document both with their defaults.

#### Scenario: The personal template fields take their defaults
- **GIVEN** a configuration file without any personal template field
- **WHEN** the server reads it
- **THEN** it has a cap of 100 templates per owner and of 5 242 880 bytes per template

#### Scenario: The personal template fields are read
- **GIVEN** a configuration file with `max_personal_templates = 3` and `max_personal_template_bytes = 20000`
- **WHEN** the server reads it
- **THEN** it has those two values

#### Scenario: A personal template cap of zero stops the server
- **GIVEN** a configuration with `max_personal_templates = 0`, then one with `max_personal_template_bytes = 0`
- **WHEN** the server binary starts with each
- **THEN** it exits with an error naming that field each time

### Requirement: An owner lists its personal templates

`GET /templates` SHALL answer a signed-in owner with `{ "templates": [...] }`, its own templates only, the most recently changed first, each with `id`, `title` (`""` when it has none), `page` (the name of its page), `elements`, `images`, `sha256` (the lowercase hexadecimal SHA-256 of its file) and `updated` (milliseconds). It SHALL carry `Cache-Control: private, no-cache` and `X-Content-Type-Options: nosniff`.

#### Scenario: The list holds the caller's templates only
- **GIVEN** signed-in owners A and B, A with the templates "Teams" and "Flow", B with the template "Other"
- **WHEN** A requests `/templates`
- **THEN** the list holds "Teams" and "Flow", the last changed first, and does not name "Other"

#### Scenario: The list gives the fields of each template
- **GIVEN** a signed-in owner A whose template titled "Teams" holds the page "Crews" with a Base, a Post-it and an image
- **WHEN** A requests `/templates`
- **THEN** its entry has a 22-character `id`, the title "Teams", the page "Crews", 3 elements, 1 image, the `sha256` of the bytes `/templates/<id>` gives, and an `updated` time

### Requirement: An owner creates an empty personal template

`POST /templates` with an empty body SHALL store a new template of the caller: a new id of 22 characters, drawn apart from the names of boards and the ids of the catalogue, an empty title, and a document of one empty page named "Page 1". It SHALL answer 200 with `{ "id": <id> }`.

#### Scenario: The server creates an empty template of the caller
- **GIVEN** a signed-in owner A
- **WHEN** A sends `POST /templates` with its session, token and the server's origin
- **THEN** the answer is 200 with a new id of 22 characters, and the list of A holds it with the title "", the page "Page 1" and 0 elements

### Requirement: An owner makes a personal template from a file

`POST /templates/import` SHALL take a `.ttufx` body and store it as a new template of the caller, titled with the file's title trimmed and cut to `max_title_chars`. The file SHALL pass the checks of a template file (requirement "A personal template file is checked like an import"); a refused file SHALL store nothing.

#### Scenario: A one-page file becomes a personal template
- **GIVEN** a signed-in owner A and a one-page `.ttufx` titled "Teams" whose page "Crews" holds a Base and a Post-it
- **WHEN** A sends it to `POST /templates/import` with its session, token and the server's origin
- **THEN** the answer is 200 with a new id, the list of A holds it titled "Teams" with the page "Crews" and 2 elements, and `/templates/<id>` gives the bytes that were sent

### Requirement: A personal template file is checked like an import

Every file the template routes store SHALL be within `max_personal_template_bytes` (413 `too-large`, checked before the body is held whole), within the import bounds (400 `too-large-unpacked`), read by the codec (400 `invalid-file`, `too-new`), of one page (400 `not-one-page`), valid as an imported document (its code, `too-many-shapes` included), with images the image pipeline keeps unchanged (400 `bad-image`), and with no frame (a shape whose definition is of the Frame family, read from the table of shape definitions) nor slide sequence (400 `has-frames`). The caller is checked before the body is read, and the body is read up to the cap, never further.

#### Scenario: A file of two pages is not a personal template
- **GIVEN** a signed-in owner A and a valid `.ttufx` of two pages
- **WHEN** A sends it to `POST /templates/import`
- **THEN** the answer is 400 `not-one-page` and A has no template

#### Scenario: A file holding a frame is not a personal template
- **GIVEN** a signed-in owner A and a valid one-page `.ttufx` holding a frame and a Post-it
- **WHEN** A sends it to `POST /templates/import`
- **THEN** the answer is 400 `has-frames` and A has no template

#### Scenario: A template file the codec refuses is refused
- **GIVEN** a signed-in owner A
- **WHEN** A sends to `POST /templates/import` a file that is not an archive, then a one-page `.ttufx` of a newer format version
- **THEN** the answers are 400 `invalid-file` and 400 `too-new`, and A has no template

#### Scenario: A template file beyond its limits is refused
- **GIVEN** a server configured with `max_personal_template_bytes = 20000`, `max_shapes_per_document = 3` and `max_import_unpacked_bytes = 1000000`, and a signed-in owner A
- **WHEN** A sends a file of 30 000 bytes, a one-page `.ttufx` of four Post-its, a one-page `.ttufx` whose `document.json` unpacks to 2 000 000 bytes, and a one-page `.ttufx` whose PNG asset carries a `tEXt` chunk
- **THEN** the answers are 413 `too-large`, 400 `too-many-shapes`, 400 `too-large-unpacked` and 400 `bad-image`, and A has no template

### Requirement: An owner reads and saves its personal template

`GET /templates/<id>` SHALL give the owner the stored bytes of its template as a `.ttufx` download (`Content-Type: application/zip`, a `Content-Disposition` naming `<id>.ttufx`, `Cache-Control: private, no-cache`, `X-Content-Type-Options: nosniff`). `PUT /templates/<id>` with a `.ttufx` body SHALL replace the file after the same checks as a new one, keep the title and set `updated`; a refused file SHALL leave the template unchanged.

#### Scenario: An owner downloads its template
- **GIVEN** a signed-in owner A with a template made from a one-page file
- **WHEN** A requests `/templates/<id>`
- **THEN** the answer is 200 with the bytes of that file and the four headers, and they open as a one-page document

#### Scenario: An owner saves its template
- **GIVEN** a signed-in owner A with a template titled "Teams" holding one Post-it
- **WHEN** A sends `PUT /templates/<id>` with a one-page file holding two Post-its and titled "Other"
- **THEN** the answer is 204, `/templates/<id>` gives the new bytes, and the list gives "Teams" with 2 elements and a later `updated`

#### Scenario: A refused save keeps the template
- **GIVEN** a signed-in owner A with a template holding one Post-it
- **WHEN** A sends `PUT /templates/<id>` with a file of two pages
- **THEN** the answer is 400 `not-one-page` and `/templates/<id>` gives the bytes it gave before

### Requirement: An owner renames, duplicates and deletes its personal templates

`PUT /templates/<id>/title` SHALL set the title to 1 to `max_title_chars` characters once trimmed (else 400 `bad-title`). `POST /templates/<id>/duplicate` SHALL store a new template of the caller with a copy of the file, titled "Copy of <title>" (as sent by the page), independent of the first. `DELETE /templates/<id>` SHALL remove the template for good and answer 204.

#### Scenario: The server renames a template
- **GIVEN** a signed-in owner A with a template titled "Teams"
- **WHEN** A sets its title to "  Crews  ", then to "   "
- **THEN** the first answer is 204 and the list gives "Crews"; the second is 400 `bad-title` and the title stays "Crews"

#### Scenario: A duplicate is an independent template
- **GIVEN** a signed-in owner A with a template "Teams" holding one Post-it
- **WHEN** A duplicates it with the title "Copy of Teams", then saves the copy with a file of two Post-its
- **THEN** the list holds "Copy of Teams" with 2 elements under a new id and "Teams" with 1 element

#### Scenario: The server deletes a template for good
- **GIVEN** a signed-in owner A with a template "Teams"
- **WHEN** A deletes it
- **THEN** the answer is 204, the list no longer holds it, `/templates/<id>` answers 404, and the database holds no row of it

### Requirement: Only the owning account reaches a personal template

Every `/templates` route SHALL answer 403 `forbidden` to a request without an owner session or its `X-CSRF-Token`, and a write also to a request whose `Origin` is not the server's, before reading a body. A template of another account SHALL be answered 404 `not-found`, as an unknown id, so that no id leaks. Guests, readers and `trust_address_roles` reach no route.

#### Scenario: The template routes need the session, its token and the server's origin
- **GIVEN** a signed-in owner A with a template "Teams", and the guest token of a link of a board of A
- **WHEN** a client lists, reads, saves, renames, duplicates and deletes "Teams", and creates a template, each once without a session, once with only the guest token, once with A's session and no token, and, for the writes, once with A's session, its token and `Origin: http://evil.example`
- **THEN** every answer is 403 `forbidden`, "Teams" is unchanged and A has one template

#### Scenario: A template route refuses before reading a body
- **GIVEN** a signed-in owner A with a template "Teams"
- **WHEN** a client without a session renames, duplicates, saves "Teams" and makes a template from a file, each with a body announced but never sent in full
- **THEN** every answer is 403 `forbidden` without waiting for the body, and A has one template

#### Scenario: Another owner's template is not found
- **GIVEN** signed-in owners A and C, A with a template "Teams"
- **WHEN** C, with its session, token and the server's origin, reads, saves, renames, duplicates and deletes the id of "Teams", then an id that does not exist
- **THEN** every answer is 404 `not-found`, "Teams" is unchanged, and C has no template

### Requirement: An owner keeps a bounded number of personal templates

Creating, making from a file or duplicating a template SHALL be refused with 400 `too-many-templates` when the caller already has `max_personal_templates`. A write that carries a file SHALL take the caller's import slot (`max_running_imports_per_owner`, 429 `import-running`) and SHALL be refused 507 `disk-full` below the free-disk floor, as an import; a duplicate SHALL be refused 507 `disk-full` below the floor too; a refused write stores nothing.

#### Scenario: A template beyond the count cap is refused
- **GIVEN** a server configured with `max_personal_templates = 2`, and a signed-in owner A with two templates
- **WHEN** A creates a template, makes one from a valid file, and duplicates one
- **THEN** the three answers are 400 `too-many-templates` and A still has two templates

#### Scenario: A template write while an import runs is refused
- **GIVEN** a signed-in owner A with a template, and an import of A whose body is only half sent
- **WHEN** A saves its template with a valid file
- **THEN** the answer is 429 `import-running` and the template is unchanged

#### Scenario: A template write below the free-disk floor is refused
- **GIVEN** a server configured with `min_free_disk_gb = 1000000000`, and a signed-in owner A
- **WHEN** A makes a template from a valid one-page file
- **THEN** the answer is 507 `disk-full` and A has no template

#### Scenario: A duplicate below the free-disk floor is refused
- **GIVEN** a server configured with `min_free_disk_gb = 1000000000`, and a signed-in owner A with an empty template
- **WHEN** A duplicates it
- **THEN** the answer is 507 `disk-full` and A has one template

### Requirement: The logs of personal templates hold no content

The server SHALL log each stored, saved, renamed, duplicated or deleted template with an event (`personal-template-<action>`), its id and its size, and each refused write with `personal-template-refused` and its reason. No log line SHALL hold a title, a page name, a text of the template, an owner's address, name or id.

#### Scenario: A refused template write is logged without its content
- **GIVEN** a signed-in owner A named "Ada Example" and a two-page `.ttufx` titled "Secret plan" whose pages are "Hidden page" and "Other"
- **WHEN** A sends it to `POST /templates/import`, then makes a template from a one-page file titled "Secret plan"
- **THEN** the log holds a `personal-template-refused` line with the reason `not-one-page` and a `personal-template-created` line with an id, and no line holds "Secret plan", "Hidden page", "Ada Example", A's address or A's id

### Requirement: Deleting an account erases its personal templates

The deletion of an account (spec `owner-auth`) SHALL remove every personal template of the account in the same transaction as its other rows: once it answers, no template row names the account. The templates of other accounts SHALL stay.

#### Scenario: The templates of a deleted account are erased
- **GIVEN** signed-in owners A and B, A with the templates "Teams" and "Flow", B with the template "Other"
- **WHEN** A deletes its account
- **THEN** the database holds no template row of A, B's list still holds "Other", and after A signs in again its list of templates is empty

### Requirement: Personal templates stay apart from the catalogue

Personal templates SHALL live in their own routes and ids: an id of a personal template SHALL answer 404 on `/catalogue/<id>`, an id of the catalogue SHALL answer 404 on `/templates/<id>`, and no personal template route SHALL change the catalogue.

#### Scenario: An exported template does not reach the catalogue
- **GIVEN** a server whose catalogue holds `team-start`, and a signed-in owner A who exported a page as a template
- **WHEN** A requests `/catalogue`, `/catalogue/<id of its template>` and `/templates/team-start`
- **THEN** the catalogue lists `team-start` alone with the version it had, and the two other answers are 404

### Requirement: Export as template makes a personal template of a page

Choosing Export as template in the menu of a page row (spec `pages`) SHALL make a new personal template of the signed-in owner from a snapshot of that page (spec `document-file`, "A page exported as a template is a self-contained one-page file"), titled with the page name, and SHALL show "“<page>” was exported to your templates." (in French "« <page> » a été exporté dans vos modèles."). A refusal SHALL show "The page could not be exported as a template: <reason>." (in French "La page n'a pas pu être exportée comme modèle : <raison>."). The board SHALL NOT change and its history SHALL hold no new step.

#### Scenario: Export as template adds the page to the templates
- **GIVEN** a signed-in owner A on its online board whose page "Crews" holds a Base and a Post-it
- **WHEN** A opens the menu of "Crews" in the page list and chooses Export as template
- **THEN** the page shows "“Crews” was exported to your templates.", the board still holds the Base and the Post-it, and the list of A's templates (`/templates`) holds "Crews"

#### Scenario: A refused export is explained
- **GIVEN** a server configured with `max_personal_templates = 1`, and a signed-in owner A with one template, on its online board of the page "Crews"
- **WHEN** A chooses Export as template in the menu of "Crews"
- **THEN** the page shows "The page could not be exported as a template: you have reached the number of templates this server allows." and A still has one template

#### Scenario: Export as template is not an undo step
- **GIVEN** a signed-in owner A on its online board who placed a Post-it on the page "Crews"
- **WHEN** A exports "Crews" as a template, then presses Cmd/Ctrl+Z, then Cmd/Ctrl+Shift+Z
- **THEN** the undo removes the Post-it and the redo puts it back, and the template still holds the Post-it

### Requirement: A personal template is a copy independent of its source

A template made by Export as template SHALL NOT follow its source: a later change of the board or of the page, and the deletion of the board, SHALL leave the template as it was exported.

#### Scenario: Changing the board after an export leaves the template unchanged
- **GIVEN** a signed-in owner A who exported its page "Crews" holding one Post-it as a template
- **WHEN** A places a second Post-it on "Crews", renames the page "Teams", then opens the template from the Templates card
- **THEN** the template editor shows one Post-it, and the Templates card lists the template as "Crews"

#### Scenario: Deleting the source board keeps the template
- **GIVEN** a signed-in owner A with a board "Plan" holding an image, and a template made from a one-page file of a page of "Plan" holding that image
- **WHEN** A deletes "Plan", then deletes it forever
- **THEN** `/templates` still lists the template and `/templates/<id>` gives the bytes it gave before

### Requirement: The template editor opens a personal template on its one page

The address `/?template=<id>` SHALL open the template of the signed-in owner in the template editor: its one page, its title (or "Untitled template") in the top bar with the word "Template", no page control, no Share button, no Presentation button, no Frame tile, no facilitation, no list of participants, and no New, Open, Save As or Properties command. A visitor without a session SHALL see the sign-in screen; an id that is not a template of the owner SHALL show "This template cannot be opened." with a link to the documents page.

#### Scenario: New template opens an empty single-page editor
- **GIVEN** a signed-in owner A on the documents page
- **WHEN** A presses New template
- **THEN** the template editor shows an empty board, "Untitled template" and "Template" in the top bar, and no page control

#### Scenario: The template editor offers no pages, sharing or presentation
- **GIVEN** a signed-in owner A with a template holding a Post-it
- **WHEN** A opens it from the Templates card
- **THEN** the editor shows the Post-it, and holds no page control, no Share button, no Presentation button, no Frame tile, no Lead button and no New, Open, Save As or Properties button, while the Post-it, Text and Shapes tiles are shown

#### Scenario: The New and Open shortcuts do nothing in the template editor
- **GIVEN** a signed-in owner A in the template editor of a template "Crews"
- **WHEN** A presses Cmd/Ctrl+O, then Cmd/Ctrl+N, on the board
- **THEN** no file chooser opens, no window or board opens, and the editor still shows "Crews"

#### Scenario: A template of another owner does not open
- **GIVEN** signed-in owners A and C, A with a template
- **WHEN** C opens `/?template=<id of A's template>`
- **THEN** the page shows "This template cannot be opened." and a link "My boards", and no board

#### Scenario: A visitor without a session is asked to sign in to open a template
- **GIVEN** a template of an owner A
- **WHEN** a browser without a session opens `/?template=<id>`
- **THEN** the page shows the sign-in screen and no board

### Requirement: The template editor keeps one page and no frame

In the template editor no ordinary gesture SHALL add a page or a frame: there is no page control (requirement "The template editor opens a personal template on its one page"), no Frame tile, and a paste SHALL leave out the frames of the clipboard and paste the rest at its place, as one undo step.

#### Scenario: A pasted frame is left out in the template editor
- **GIVEN** a signed-in owner A who copied a frame and a Post-it on its online board
- **WHEN** A opens one of its templates and pastes
- **THEN** the template holds the Post-it and no frame, one Cmd/Ctrl+Z removes the pasted Post-it and Cmd/Ctrl+Shift+Z puts it back, and after a reload the editor shows the Post-it and no frame

### Requirement: The template editor saves each change

The template editor SHALL save its document to the server one second after the last change, one save at a time, and show "Saving…" then "Saved" in the top bar. A refused save, or one that does not reach the server, SHALL show "Not saved" and the alert "The template could not be saved: <reason>."; the next change or the Save shortcut tries again (no timed retry). The Save shortcut and the Save command SHALL save at once, download no file and open no browser dialog.

#### Scenario: A change is saved to the template
- **GIVEN** a signed-in owner A in the template editor of an empty template
- **WHEN** A places a Post-it, waits for "Saved", and reloads the page
- **THEN** the editor shows the Post-it, and the Templates card gives the template a later date

#### Scenario: A refused save is shown
- **GIVEN** a server configured with `max_personal_template_bytes = 20000`, and a signed-in owner A in the template editor of an empty template
- **WHEN** A imports an image of 40 000 bytes
- **THEN** the top bar shows "Not saved" and the page shows "The template could not be saved: the template is larger than this server allows."

#### Scenario: Undo in the template editor is saved
- **GIVEN** a signed-in owner A in the template editor who placed a Post-it and waited for "Saved"
- **WHEN** A presses Cmd/Ctrl+Z, waits for "Saved", and reloads the page
- **THEN** the editor shows no Post-it, and Cmd/Ctrl+Shift+Z before the reload would have put it back as one step

#### Scenario: The Save shortcut saves the template at once
- **GIVEN** a signed-in owner A in the template editor of an empty template
- **WHEN** A places a Post-it and at once presses Cmd/Ctrl+S
- **THEN** the top bar shows "Saved", no file is downloaded, and after a reload the editor shows the Post-it

### Requirement: The template editor speaks the browser's language and wears the server theme

The texts of the template editor (Template, Untitled template, Saving…, Saved, Not saved, its messages and its screen of a template that cannot be opened; in French "Modèle", "Modèle sans titre", "Enregistrement…", "Enregistré", "Non enregistré", "Ce modèle ne peut pas être ouvert.") SHALL follow the language of the browser, as the other online screens, and the editor SHALL wear the theme of its server as an online board does (spec `server-theme`): the screen of a template that cannot be opened shows the logo of the theme above its title, and the board keeps its look (spec `screen-theme`).

#### Scenario: The template editor speaks French in a French browser
- **GIVEN** a signed-in owner A in a browser in French, with an empty template
- **WHEN** A opens it and places a Post-it
- **THEN** the top bar shows "Modèle sans titre", "Modèle" and then "Enregistré"

#### Scenario: The template screens wear the theme of their server
- **GIVEN** a server whose theme `theme.css` sets `--ttufx-color-surface: #102030` and describes `logo.svg` with alt text `Example organisation`, and signed-in owners A and C, A with a template
- **WHEN** C opens `/?template=<id of A's template>`
- **THEN** the screen "This template cannot be opened." has the background `#102030` and shows the image of `/theme/logo.svg` with alt text `Example organisation` above its title
