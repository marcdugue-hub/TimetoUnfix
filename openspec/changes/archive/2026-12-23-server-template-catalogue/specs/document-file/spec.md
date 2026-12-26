## ADDED Requirements

### Requirement: A page template is a one-page document file

A page template SHALL be a `.ttufx` file of this format, read with the rules of "Files that are refused" within given limits on its entries and its unpacked bytes, whose document holds exactly one page. Reading a template SHALL refuse a file of more than one page with a reason of its own, distinct from an invalid or too new file. A template adds no field: the format version does not change, and a template opens as any document.

#### Scenario: A one-page file reads as a template
- **GIVEN** a `.ttufx` file saved from a document of one page holding a Base and an image
- **WHEN** it is read as a template
- **THEN** it is accepted, with its one page, its two shapes and its image asset, equal to what reading it as a document gives

#### Scenario: A file of two pages is not a template
- **GIVEN** a valid `.ttufx` file of two pages
- **WHEN** it is read as a template
- **THEN** it is refused as not one page, and the same file still opens as a document of two pages

#### Scenario: A version 1 file reads as a one-page template
- **GIVEN** a valid `.ttufx` file of format version 1 holding a Post-it
- **WHEN** it is read as a template
- **THEN** it is accepted as one page named `Page 1` holding the Post-it

#### Scenario: A template is refused like a document
- **GIVEN** a file that is not a ZIP archive, then a file whose manifest has a format version above the one known, then a one-page file whose declared image is missing from the archive
- **WHEN** each is read as a template
- **THEN** they are refused as invalid, too new and invalid, exactly as when they are opened as documents

#### Scenario: A template over the limits is refused
- **GIVEN** a valid one-page file whose entries unpack to more bytes than the limit given to the reading, then one with more entries than the limit
- **WHEN** each is read as a template with those limits
- **THEN** each is refused as too large, before its document is read
