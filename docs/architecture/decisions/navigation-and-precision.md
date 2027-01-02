# Navigation and precision

Keep camera inputs replayable and outside edit history. Compute alignment tolerance in screen space and apply grid and guide choices to gestures. Rotation affects hit testing. Touch distinguishes tablet editing from phone viewing. Measure camera movement during collaboration.

## Alternatives and costs

Treating every pointer alike reduces code but conflicts with pinch navigation and small viewports. Multiple input paths require parity checks.

Revisit if a new device class or measured frame budget invalidates the current interaction model.

Source decisions 0020, 0025, 0026, 0035, 0125, 0130, 0142, 0143.
