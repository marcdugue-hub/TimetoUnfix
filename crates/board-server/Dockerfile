# The image of board-server (collab-spike, design D10). Built from the repository root:
#   docker build -f crates/board-server/Dockerfile -t ttufx-board-server:spike .
# Runs as a non-root user and writes nothing on disk, so `docker run --read-only` works.

FROM rust:1.98-slim AS build
WORKDIR /src
# The workspace manifests and sources only (no rust-toolchain.toml: the image's toolchain is the
# pinned one, and the WASM target is not needed here).
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release -p board-server --locked

FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /src/target/release/board-server /usr/local/bin/board-server
COPY crates/board-server/board-server.docker.toml /etc/board-server/board-server.toml
USER nonroot
EXPOSE 7171
ENTRYPOINT ["/usr/local/bin/board-server", "--config", "/etc/board-server/board-server.toml"]
