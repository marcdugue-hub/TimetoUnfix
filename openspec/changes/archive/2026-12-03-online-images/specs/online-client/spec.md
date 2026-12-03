## ADDED Requirements

### Requirement: The page fetches the pictures of the board from the server

A page joined to an online board SHALL, for every asset its board names and it does not hold (in a welcome or a patch of another participant), fetch the picture from the server once, take it in through the local pipeline of `image-import`, and keep it only when its SHA-256 is the asset's id. Until then, or when it fails, the image SHALL show the placeholder of a missing asset.

#### Scenario: A participant who joins later sees the images
- **GIVEN** an owner on an online board who imported a PNG and a JPEG
- **WHEN** a guest joins the board
- **THEN** the guest's page shows both images with their pictures loaded without an error

#### Scenario: A picture altered on the way is not shown
- **GIVEN** an owner on an online board who imported a PNG, and a second participant whose answers from the media address are replaced by the bytes of another PNG
- **WHEN** the second participant joins the board
- **THEN** its page shows the placeholder of a missing asset for the image, and holds no asset of the other PNG

#### Scenario: A picture is fetched once
- **GIVEN** two owners on the same online board
- **WHEN** the first imports a PNG and then duplicates its image twice
- **THEN** the second page shows three images with their pictures and requested the media address of that asset once

#### Scenario: The images come back after a reconnection
- **GIVEN** two participants on the same online board, the connection of the second lost
- **WHEN** the first imports a PNG, then the connection of the second comes back
- **THEN** the second page shows the image with its picture loaded without an error

### Requirement: The served page shares images under the content security policy

The built web page served by the server with its policy (spec `sync-server`) SHALL send and fetch pictures on the server's own address with no violation of the policy reported.

#### Scenario: The served page shares an image under the policy
- **GIVEN** two participants on the built web page served by the server, on the same board
- **WHEN** the first imports a PNG with the Import image button
- **THEN** the second page shows the image with its picture loaded without an error, and neither page reported a violation of the policy
