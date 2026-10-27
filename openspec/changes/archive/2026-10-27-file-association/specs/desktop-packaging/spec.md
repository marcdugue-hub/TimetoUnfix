# Spec Delta

## ADDED Requirements

### Requirement: The package declares the document type of its files

The system SHALL declare the `.ttufx` type as a document type of the application in the configuration
of the package, so that macOS, Windows and Linux hand a `.ttufx` file to the application: the
extension `ttufx`, a name and a description of the type, the role of an editor, the icon of the
application, and the mime type `application/x-ttufx` where the system has one — which the package of
Linux carries. The type SHALL be declared once, by the packaging configuration, and not by a second
mechanism next to it. Installing the package SHALL be enough to declare it, for the user who
installed it, with no administrator rights on Windows (the install stays per-user); an unsigned build may still need the
confirmation of the system before it becomes the default application of the type. The packaged smoke
SHALL still pass, and it SHALL check the declaration of the type on the system whose package carries
it in a file the test can read.

#### Scenario: The package declares the .ttufx type

- **WHEN** the configuration of the package is read
- **THEN** it declares the extension `ttufx` with a name, a description, the editor role, the icon of the application and the mime type `application/x-ttufx`, and that declaration appears once

#### Scenario: The macOS app declares its document type

- **WHEN** the packaged macOS app is read as a bundle
- **THEN** its `Info.plist` declares the extension `ttufx` with the editor role, and the packaged smoke finds it
