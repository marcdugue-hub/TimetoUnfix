# Desktop file ownership

The main process owns paths and associates a file with each window. Expose opaque references over checked IPC. Open into a separate window and distinguish save from Save As. Register file associations and preserve the application name through OS lifecycle events.

## Alternatives and costs

Passing paths into the renderer simplifies calls but weakens isolation. The opaque handover requires explicit cancellation, window and stale-reference handling.

Revisit if a new host needs transferable file capabilities or multi-window ownership changes.

Source decisions 0018, 0042, 0043, 0049, 0085.
