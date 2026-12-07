# Spec Delta

## ADDED Requirements

### Requirement: A follower who reconnects comes back to the facilitation

A page whose connection is lost while a presentation of another participant runs SHALL keep showing the last slide it received; once joined again, it SHALL show the slide the server gives, or end its presentation when the presentation ended meanwhile. A page joined again while an owner leads SHALL show the status "Following <name>" again.

#### Scenario: A follower comes back to the current slide
- **GIVEN** Ada presents the slide "A" of a sequence "A", "B", "C", and Bob follows, his connection lost
- **WHEN** Ada goes to "B", then Bob's connection comes back
- **THEN** within two seconds Bob's page shows the presentation with the slide "B" and the number "2 / 3"

#### Scenario: A follower comes back after the end of the presentation
- **GIVEN** Ada presents and Bob follows, his connection lost
- **WHEN** Ada presses Escape, then Bob's connection comes back
- **THEN** within two seconds Bob's page shows no presentation

#### Scenario: The follow status comes back after a reconnection
- **GIVEN** Ada leads and Bob's top bar shows "Following Ada", his connection lost
- **WHEN** Bob's connection comes back
- **THEN** within two seconds Bob's top bar shows "Following Ada"
