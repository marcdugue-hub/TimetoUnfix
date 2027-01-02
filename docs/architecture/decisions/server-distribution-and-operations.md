# Server distribution and operations

Build one image with the web client and server. Use the supported Debian runtime and fail closed on unsafe configuration. Keep asset failures distinct from application navigation. Publish versioned images. Only the operator handles production across all services, including reads.

## Alternatives and costs

Direct deployment from the project would shorten handoff but expose infrastructure. Separating delivery requires explicit migration, rollback, proxy and endpoint notes.

Revisit if runtime support or the deployment contract changes with explicit owner approval.

Source decisions 0127, 0128, 0133, 0150, 0152.
