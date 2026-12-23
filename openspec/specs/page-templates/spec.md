# page-templates Specification

## Purpose

An online server holds a read-only catalogue of one-page templates, supplied by the project owner, versioned with TimeToUnfix and shipped with the server image, checked at start and handed only to signed-in owners, with no way to publish to it from the interface or the network.

## Requirements

### Requirement: The catalogue comes from the configuration

The configuration file SHALL accept an optional `templates_dir` and three caps: `max_template_bytes` (default 5 242 880), `max_templates` (default 100) and `max_catalogue_bytes` (default 52 428 800). Without `templates_dir` the catalogue SHALL be empty. The example configuration SHALL document the four fields with their defaults.

#### Scenario: The catalogue fields take their defaults
- **GIVEN** a configuration file without any catalogue field
- **WHEN** the server reads it
- **THEN** it has no templates directory, a template cap of 5 242 880 bytes, a count cap of 100 and a catalogue cap of 52 428 800 bytes

#### Scenario: The catalogue fields are read
- **GIVEN** a configuration file with `templates_dir = "/srv/templates"`, `max_template_bytes = 2000`, `max_templates = 3` and `max_catalogue_bytes = 9000`
- **WHEN** the server reads it
- **THEN** it has those four values

#### Scenario: Without a templates directory the catalogue is empty
- **GIVEN** a server started without `templates_dir`
- **WHEN** a signed-in owner requests `/catalogue`
- **THEN** it receives the status 200 and an empty list of templates

### Requirement: The server refuses an unsafe catalogue configuration

The server SHALL refuse to start when a catalogue cap is 0, or when `templates_dir` is its data directory, holds it or lies inside it, or is its web root, holds it or lies inside it, so that the catalogue is never written at run time, never read from the database's directory and never served without a session. A `templates_dir` that does not exist or cannot be read SHALL NOT stop the server: it logs a `templates-missing` warning and the catalogue is empty.

#### Scenario: A catalogue cap of zero stops the server
- **GIVEN** a configuration with `max_template_bytes = 0`, then one with `max_templates = 0`, then one with `max_catalogue_bytes = 0`
- **WHEN** the server binary starts with each
- **THEN** it exits with an error naming that field each time

#### Scenario: A templates directory in the data directory stops the server
- **GIVEN** a configuration whose `templates_dir` is its `data_dir`, then one whose `templates_dir` is the parent of its `data_dir`, then one whose `templates_dir` is a folder inside its `data_dir`
- **WHEN** the server binary starts with each
- **THEN** it exits with an error naming `templates_dir` each time

#### Scenario: A templates directory in the web root stops the server
- **GIVEN** a configuration whose `templates_dir` is its `web_root`, then one whose `templates_dir` is a folder inside its `web_root`
- **WHEN** the server binary starts with each
- **THEN** it exits with an error naming `templates_dir` each time

#### Scenario: A missing templates directory leaves an empty catalogue
- **GIVEN** a server whose `templates_dir` names a directory that does not exist
- **WHEN** it starts and a signed-in owner requests `/catalogue`
- **THEN** the server runs, its log holds a `templates-missing` warning, and the owner receives an empty list of templates

### Requirement: Each catalogue entry is checked at start

At start the server SHALL read the top level of `templates_dir` once and take as an entry each regular file named `<id>.ttufx`, the id being 1 to 64 lowercase letters, digits and hyphens that starts with a letter or a digit. An entry SHALL be kept only when it is within `max_template_bytes`, is a page template of `document-file` within the import bounds of the configuration, passes the validation of an imported document, and each of its images passes the image checks of an upload unchanged. A refused entry SHALL be left out with a `template-refused` warning that names its file and a reason, and SHALL NOT stop the server; no log line of the loading SHALL hold the content of a template (its title, page name or text).

#### Scenario: A valid one-page template is listed
- **GIVEN** a templates directory holding `team-start.ttufx`, a one-page document titled `Team start` whose page `Teams` holds a Base and a Post-it
- **WHEN** the server starts and a signed-in owner requests `/catalogue`
- **THEN** the list holds one template with the id `team-start`, the title `Team start`, the page name `Teams`, 2 elements, 0 images and the `sha256` of the file (its lowercase hexadecimal SHA-256)

#### Scenario: A template of two pages is left out
- **GIVEN** a templates directory holding a valid one-page `one.ttufx` and a valid two-page `two.ttufx` titled `Hidden title`
- **WHEN** the server starts and a signed-in owner requests `/catalogue`
- **THEN** the list holds only `one`, the log holds a `template-refused` warning for `two` with the reason `not-one-page`, and no log line holds `Hidden title`

#### Scenario: A file that is not a valid document is left out
- **GIVEN** a templates directory holding `broken.ttufx` that is not a ZIP archive, `newer.ttufx` whose manifest has a format version above the one the server knows, and `unknown.ttufx` that holds a shape of an undefined kind
- **WHEN** the server starts
- **THEN** none of them is listed, and the log holds a `template-refused` warning for each, with the reasons `invalid-file`, `too-new` and `invalid-file`

#### Scenario: A template over its caps is left out
- **GIVEN** a server with `max_template_bytes` below the size of `big.ttufx`, and a valid `small.ttufx` within it, in its templates directory
- **WHEN** the server starts and a signed-in owner requests `/catalogue`
- **THEN** the list holds only `small`, and the log holds a `template-refused` warning for `big` with the reason `file-too-large`

#### Scenario: A template whose image does not pass the checks is left out
- **GIVEN** a templates directory holding `pictured.ttufx`, a one-page template with a valid PNG image, and `tampered.ttufx`, a one-page template whose declared image bytes are not a valid image
- **WHEN** the server starts and a signed-in owner requests `/catalogue`
- **THEN** the list holds `pictured` with 1 image and not `tampered`, and the log holds a `template-refused` warning for `tampered` with the reason `bad-image`

#### Scenario: Only top-level template files of a valid name are read
- **GIVEN** a templates directory holding a valid `ok.ttufx`, a `README.md`, a valid template under the names `Bad Name.ttufx`, `.hidden.ttufx` and `sub/inner.ttufx`, and a symbolic link `link.ttufx` to a valid template
- **WHEN** the server starts and a signed-in owner requests `/catalogue`
- **THEN** the list holds only `ok`, the log holds a `template-refused` warning for `Bad Name.ttufx` with the reason `name` and for `link.ttufx` with the reason `not-a-file`, and none for `README.md`

### Requirement: The whole catalogue stays within its caps

When the kept entries are more than `max_templates`, or their files sum to more than `max_catalogue_bytes`, the server SHALL serve an empty catalogue and log a `catalogue-refused` warning with the reason `too-many` or `too-large`, so that which entries are served never depends on the order of the directory. At the end of the loading the server SHALL log the number of entries it serves.

#### Scenario: Too many templates empty the catalogue
- **GIVEN** a server with `max_templates = 2` whose templates directory holds three valid templates
- **WHEN** it starts and a signed-in owner requests `/catalogue`
- **THEN** the list is empty and the log holds a `catalogue-refused` warning with the reason `too-many`

#### Scenario: A catalogue over its size cap is empty
- **GIVEN** a server whose `max_catalogue_bytes` is below the sum of the sizes of its two valid templates and above the size of each
- **WHEN** it starts and a signed-in owner requests `/catalogue`
- **THEN** the list is empty and the log holds a `catalogue-refused` warning with the reason `too-large`

#### Scenario: The loading logs what it serves
- **GIVEN** a templates directory holding two valid templates
- **WHEN** the server starts
- **THEN** its log holds a `catalogue-loaded` line with the number 2

### Requirement: The catalogue changes only with a restart

The server SHALL hold the checked catalogue in memory from its start and SHALL NOT read `templates_dir` again while it runs: a template added, changed or removed on disk SHALL be seen only after a restart, so that a catalogue change ships with a deployment. The listing SHALL carry a `version` of the catalogue: the lowercase hexadecimal SHA-256 of the lines `<id> <sha256>\n` of the served entries in id order, so that the same files give the same version after any restart and a client sees a new version, new entries and new `sha256` values as soon as a deployment changed the catalogue; an id removed by a deployment then answers 404.

#### Scenario: A template added while the server runs is not listed
- **GIVEN** a running server whose templates directory held one valid template at start
- **WHEN** a second valid template is copied into the directory and a signed-in owner requests `/catalogue`
- **THEN** the list still holds the first template only, and after a restart of the server it holds both

#### Scenario: The catalogue version follows its files
- **GIVEN** a server started on a templates directory holding two valid templates, `a` and `b`
- **WHEN** a signed-in owner reads `/catalogue`, the server restarts on the same files, then restarts after `b.ttufx` was replaced by another valid one-page template
- **THEN** the first two listings have the same `version`, equal to the SHA-256 of the lines `a <sha256 of a>` and `b <sha256 of b>`; the third has another `version`, the same `sha256` for `a` and a new `sha256` for `b`; and an empty catalogue has the SHA-256 of the empty text as its `version`

### Requirement: Signed-in owners read the catalogue

`GET /catalogue` SHALL answer a signed-in owner (a session with its CSRF token, as the documents list) with the `version` of the catalogue and its entries in the order of their ids, each with its id, its title (the title of the document, or null), the name of its page, its number of elements, its number of images and the `sha256` of its file. `GET /catalogue/<id>` SHALL answer the same owner with the bytes of that checked file as a `.ttufx` download. Both SHALL carry `Cache-Control: private, no-cache` and `X-Content-Type-Options: nosniff`.

#### Scenario: An owner downloads a template
- **GIVEN** a server whose catalogue holds `team-start`
- **WHEN** a signed-in owner requests `/catalogue/team-start`
- **THEN** it receives the status 200, the bytes of `team-start.ttufx` as they are in the templates directory, `Content-Type: application/zip`, a `Content-Disposition` naming `team-start.ttufx`, `Cache-Control: private, no-cache` and `X-Content-Type-Options: nosniff`, and those bytes open as a one-page document

#### Scenario: The list is ordered by id
- **GIVEN** a catalogue holding `zeta`, `alpha` and `mid`
- **WHEN** a signed-in owner requests `/catalogue`
- **THEN** the entries come in the order `alpha`, `mid`, `zeta`

#### Scenario: An unknown template is not found
- **GIVEN** a server whose catalogue holds `team-start`
- **WHEN** a signed-in owner requests `/catalogue/other`, `/catalogue/Team-Start`, `/catalogue/..%2Fboard-server.toml`, `/catalogue/team-start.ttufx` and `/catalogue/`
- **THEN** it receives the status 404 with an empty body each time, never the web page

### Requirement: Only signed-in owners read the catalogue

The server SHALL refuse `GET /catalogue` and `GET /catalogue/<id>` with 403 to a request without an owner session, with a session but without its CSRF token, or from another origin, so that a guest, a reader and a signed-out browser never read the catalogue, and SHALL not tell them which ids exist.

#### Scenario: A request without a session is refused
- **GIVEN** a server whose catalogue holds `team-start`
- **WHEN** a client without a session requests `/catalogue` and `/catalogue/team-start`, then `/catalogue/other`
- **THEN** it receives the status 403 each time

#### Scenario: A session without its CSRF token is refused
- **GIVEN** a signed-in owner
- **WHEN** it requests `/catalogue` without the `X-CSRF-Token` header, then with a wrong one
- **THEN** it receives the status 403 each time

#### Scenario: A guest or a reader page cannot read the catalogue
- **GIVEN** a server with a signed-in owner's board, a guest link and a reader link, and a catalogue holding `team-start`
- **WHEN** a browser that never signed in opens the board by the guest link, then by the reader link, and the page requests `/catalogue` and `/catalogue/team-start`
- **THEN** each request is answered 403

#### Scenario: A signed-in owner's page reads the catalogue
- **GIVEN** a server whose catalogue holds `team-start`
- **WHEN** an owner signs in, opens the documents page, and the page requests `/catalogue` with the CSRF token of its session
- **THEN** the answer lists `team-start`

### Requirement: Nothing publishes to the catalogue

The server SHALL offer no route that adds, changes or removes a catalogue entry: any method other than `GET` and `HEAD` on `/catalogue` and `/catalogue/<id>` SHALL answer 405, even for a signed-in owner, and the owner interface SHALL offer no action to publish a board or a page to the catalogue.

#### Scenario: A write to the catalogue is not allowed
- **GIVEN** a signed-in owner and a catalogue holding `team-start`
- **WHEN** it sends `POST /catalogue`, `PUT /catalogue/team-start` and `DELETE /catalogue/team-start` with its CSRF token, a `.ttufx` body and the server's origin
- **THEN** each answer is 405, and the catalogue still lists `team-start` unchanged

#### Scenario: The owner interface has no publishing action
- **GIVEN** a signed-in owner on the documents page, then on one of its boards
- **WHEN** it opens the actions of a board row, the File group of the board's toolbar, the menu of a page and the context menu of the board
- **THEN** no item reads `Publish`, `Save as template` or `Add to catalogue`, in English, nor `Publier`, `Enregistrer comme modèle` or `Ajouter au catalogue`, in French
