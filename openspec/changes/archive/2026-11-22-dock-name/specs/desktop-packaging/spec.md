# Spec Delta

## MODIFIED Requirements

### Requirement: The package carries the product name

The system SHALL name every packaged artifact after the product, **TimeToUnfix**: the application
bundle of macOS (`TimeToUnfix.app`, whose executable is `Contents/MacOS/TimeToUnfix`), the
executable of Windows (`TimeToUnfix.exe`), the executable of Linux (`TimeToUnfix`, in the
`/opt/TimeToUnfix` folder of the deb and in the AppImage), the entry of the application menu of
Linux, and every installer and package file (`TimeToUnfix-<version>-<os>-<arch>.<ext>`: dmg,
NSIS installer, AppImage and deb). The document type of the application SHALL carry the same name
(`TimeToUnfix document`, see "The package declares the document type of its files"). The npm
package name `timetounfix`, the application id `io.github.marcdugue-hub.timetounfix` and the
extension `.ttufx` SHALL stay as they are. The workflows and the scripts that name a packaged file
(`package.yml`, `package-smoke.yml`, `package-linux.yml`, the checksum line, the gate of the
batch) SHALL use the new names, and the checksum file of a release SHALL still list every
installer and no other file. On macOS the running packaged app SHALL be registered by the system
from its bundle `TimeToUnfix.app` under the name `TimeToUnfix`, so that the Dock (which labels a
running application by the file name of its bundle), the menu bar and the application switcher
all say TimeToUnfix.

#### Scenario: The executable has the product name
- **WHEN** the unpacked package of macOS, Windows or Linux is listed
- **THEN** the executable is `TimeToUnfix.app/Contents/MacOS/TimeToUnfix`, `TimeToUnfix.exe` or `TimeToUnfix` in the unpacked folder, and the packaged smoke starts the application from that path

#### Scenario: The installers carry the product name
- **WHEN** the package of each system is built for version `0.1.0`
- **THEN** the installer files are named `TimeToUnfix-0.1.0-<os>-<arch>.<ext>`, none is named after the old name, and the checksum file lists exactly those files

#### Scenario: The Linux package installs under the product name
- **WHEN** the files of the deb are listed
- **THEN** the executable is `/opt/TimeToUnfix/TimeToUnfix`, and the application menu entry is named `TimeToUnfix`

#### Scenario: The document type carries the product name
- **WHEN** the packaged macOS app is read as a bundle
- **THEN** its `Info.plist` names the document type `TimeToUnfix document` and the bundle `TimeToUnfix`

#### Scenario: macOS: the system names the packaged app TimeToUnfix
- **WHEN** the packaged app is started on macOS in a graphical login session (outside one the system registers no running application, and the check is reported as skipped with that reason, never as passed)
- **THEN** the bundle path that the system reports for the running application ends with `/TimeToUnfix.app`, and the name it reports for it is `TimeToUnfix`
