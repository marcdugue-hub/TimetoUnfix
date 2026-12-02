## ADDED Requirements

### Requirement: An AppImage starts where the Chromium sandbox helper cannot work

On Linux the packaged executable `TimeToUnfix` SHALL be a launcher that starts the Electron binary `TimeToUnfix.bin` beside it, keeping every argument as given. When it runs from an AppImage (an `AppRun` file beside it) on a system that refuses unprivileged user namespaces (`unshare -Ur true` fails), it SHALL add `--no-sandbox`, the probe of electron-builder's own AppRun; otherwise it SHALL keep the Chromium sandbox. The command-line tool SHALL start the app through it.

#### Scenario: The launcher turns the sandbox off in an AppImage where user namespaces are refused

- **WHEN** the launcher of a packed Linux app runs with an `AppRun` file beside it, on a system where `unshare -Ur true` fails, with the arguments `--render=job.json` and `a b.ttufx`
- **THEN** it starts `TimeToUnfix.bin` with `--no-sandbox`, `--render=job.json` and `a b.ttufx`

#### Scenario: The launcher keeps the sandbox in an AppImage where user namespaces work

- **WHEN** the launcher runs with an `AppRun` file beside it, on a system where `unshare -Ur true` succeeds, with the argument `plan.ttufx`
- **THEN** it starts `TimeToUnfix.bin` with `plan.ttufx` only

#### Scenario: The launcher keeps the sandbox outside an AppImage

- **WHEN** the launcher runs with no `AppRun` file beside it, on a system where `unshare -Ur true` fails, with the argument `plan.ttufx`
- **THEN** it starts `TimeToUnfix.bin` with `plan.ttufx` only

#### Scenario: Only the Linux package gets a launcher

- **WHEN** the afterPack hook packs the app for macOS or Windows
- **THEN** the executable of the app is left as electron-builder wrote it
