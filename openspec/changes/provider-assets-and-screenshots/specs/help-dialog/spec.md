## MODIFIED Requirements

### Requirement: The Licenses tab credits every part of the application

The system SHALL show, on the Licenses and credits tab, one credit per part of the application, in
this order, each with its name, its author or source, its license and a link: the application,
"TimeToUnfix", by "Marc Dugué, Le sens de l'IA", under "MIT OR Apache-2.0", linking to
`https://github.com/marcdugue-hub/TimetoUnfix`; the unFIX content and diagram conventions, by
"unFIX / M3K", under "CC BY-NC-SA", linking to `https://unfix.com/`; the official unFIX cards bundled for the cards dialog
(see `unfix-cards`), named "Official unFIX cards", by "unFIX / M3K (© M3K)", under "CC BY-NC-SA", linking to
`https://unfix.com/`; the fonts Inter, Lora, Caveat
and JetBrains Mono, from `@fontsource`, under "SIL OFL 1.1", linking to `https://fontsource.org/`;
the font of the Google sign-in button, "Roboto", from `@fontsource`, under "SIL OFL 1.1", linking to
`https://fontsource.org/fonts/roboto`; the font of the Microsoft sign-in button, "Selawik", from
"Microsoft", under "SIL OFL 1.1", linking to `https://github.com/microsoft/Selawik`;
the avatars, "Fluent Emoji", from Microsoft, under "MIT", linking to
`https://github.com/microsoft/fluentui-emoji`; the pictograms of Lucide, under "ISC", linking to
`https://lucide.dev/`; the pictograms of Tabler Icons, under "MIT", linking to
`https://tabler.io/icons`; and the drawings of the project, from "TimeToUnfix", under "MIT", linking
to `https://github.com/marcdugue-hub/TimetoUnfix`. These ten SHALL be the credits of the tab
today, and no credit SHALL name a license that the repository does not hold (see `assets/README.md`,
`assets/pictos/README.md`, `assets/fonts/selawik/LICENSE.txt`, `package.json` and `unfix/10-sources-et-limites.md`). The credits SHALL
come from one table of data of the page, so that a later part of the application adds one entry.
The names of the licenses, the authors, the sources and the links SHALL NOT change with the
language of the interface; the words around them SHALL follow it.

#### Scenario: The Licenses tab lists every credit

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the tab shows exactly ten credits, in this order: the application, the unFIX content and diagram conventions, the official unFIX cards, the fonts, Roboto, Selawik, the avatars, Lucide, Tabler Icons and the drawings of the project

#### Scenario: Each credit names its license and its source

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** each of the ten credits shows its name, its author or source and its license, and no field of a credit is empty

#### Scenario: The application credit names its author and its license

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the first credit is named "TimeToUnfix", its author is "Marc Dugué, Le sens de l'IA" and its license is "MIT OR Apache-2.0"

#### Scenario: The unFIX credit names unFIX and its license

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the credit of the content and diagram conventions names "unFIX / M3K" and the license "CC BY-NC-SA"

#### Scenario: The fonts credit names the four fonts

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the credit of the fonts names Inter, Lora, Caveat and JetBrains Mono, and the license "SIL OFL 1.1"

#### Scenario: The avatars credit names Fluent Emoji

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the credit of the avatars names "Fluent Emoji" and the license "MIT"

#### Scenario: The pictograms credit names Lucide, Tabler and the drawings of the project

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** one credit names Lucide under the license "ISC", one names Tabler Icons under the license "MIT", and one names the drawings of the project under the license "MIT"

#### Scenario: The credits do not change with the language

- **WHEN** the Help dialog is open on the Licenses and credits tab in French and then in English
- **THEN** the ten names, authors or sources, licenses and links are written the same way in both languages

#### Scenario: The cards credit names the cards and their license

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the third credit is named "Official unFIX cards", its source is "unFIX / M3K (© M3K)" and its license is "CC BY-NC-SA"

#### Scenario: The sign-in fonts credits name Roboto and Selawik

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the fifth credit is named "Roboto", its source is "@fontsource" and its license is "SIL OFL 1.1", and the sixth is named "Selawik", its source is "Microsoft" and its license is "SIL OFL 1.1"

### Requirement: The credits open their links outside the application

The system SHALL give every credit of the Licenses and credits tab one link to the address of its
source, and pressing it SHALL open that address outside the application through the host adapter,
SHALL leave the page on the editor with the dialog open, and SHALL NOT open an application window.
The address opened SHALL be the one of the credit, over `https`, and the shell SHALL open nothing
else (`desktop-shell`).

#### Scenario: A link opens outside the page

- **WHEN** the Help dialog is open on the Licenses and credits tab and the user presses the link of the unFIX credit
- **THEN** the address `https://unfix.com/` is opened outside the application, the page still shows the editor with the dialog open, and no application window was opened

#### Scenario: Every credit has its own link

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** each of the ten credits holds one link, and the links are the ten addresses of the credits (the unFIX content and the official cards share the address of the publisher)
