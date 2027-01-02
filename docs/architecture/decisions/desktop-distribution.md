# Desktop distribution

Pin Electron and electron-builder. Package the built page, shell, CLI, skill and license notices. Keep installer names and application icons consistent. Test the unpacked application and Linux package paths. Publish checksums with the release artifacts.

## Alternatives and costs

Platform-specific builders would offer finer control but duplicate metadata. Unsigned distribution leaves platform warnings and Linux sandbox constraints to document.

Revisit if signing, automatic updates or a platform policy changes.

Source decisions 0019, 0056, 0064, 0100.
