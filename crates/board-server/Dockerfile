# The image of board-server (change sync-server, design D12): the server of the online mode and the
# web page. Build the page first, then the image, from the repository root:
#   npm run build
#   docker build -f crates/board-server/Dockerfile -t ttufx-board-server .
# Run with a read-only root file system and one volume:
#   docker run --read-only --tmpfs /tmp -v ttufx-data:/data -p 7171:7171 ttufx-board-server
# A new named volume receives /data/board-server.toml from the image (listen on every interface,
# data in /data, the page in /srv/web; every other limit takes its default, see
# board-server.example.toml): edit it in the volume. The database is /data/board-server.sqlite.
# Owners sign in with Google or Microsoft (change owner-auth): before exposing the server, set
# public_url, the [providers] entries and the [[owners]] whitelist in that file. It keeps
# trust_address_roles = false: the server refuses to trust roles from the join address on a
# non-loopback listen address. The catalogue of page templates is assets/templates/ of the repository,
# copied to /srv/templates.

FROM rust:1.98-slim AS build
WORKDIR /src
# The workspace manifests and sources only (no rust-toolchain.toml: the image's toolchain is the
# pinned one, and the WASM target is not needed here).
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release -p board-server --locked

# The runtime base is pinned by digest (change server-base-debian13, decision 0150): every build of a
# version takes the same base. Debian 13, like the build stage. Bump the digest on purpose, in a
# change of its own, when a scan reports the base stale.
FROM gcr.io/distroless/cc-debian13:nonroot@sha256:147226966a55b5d45e282d5c504872f2b0abcc2ef2a3a7eba44f8e175f872bdd
COPY --from=build /src/target/release/board-server /usr/local/bin/board-server
COPY --chown=nonroot:nonroot crates/board-server/board-server.docker.toml /data/board-server.toml
COPY temp/dist /srv/web
# The versioned catalogue of page templates (change server-template-catalogue), read once at start;
# owned by root and read-only like the page.
COPY assets/templates /srv/templates
VOLUME /data
USER nonroot
EXPOSE 7171
ENTRYPOINT ["/usr/local/bin/board-server", "--config", "/data/board-server.toml"]
