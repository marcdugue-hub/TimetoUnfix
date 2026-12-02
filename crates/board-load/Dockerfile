# The image of board-load (collab-spike, design D9), so that the load runs next to the server in
# the Docker VM rather than through the port proxy of Docker Desktop. Built from the repository root:
#   docker build -f crates/board-load/Dockerfile -t ttufx-board-load:spike .
#   docker run --rm --network container:<server container> ttufx-board-load:spike --url ws://127.0.0.1:7171/board/load

FROM rust:1.98-slim AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release -p board-load --locked
FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /src/target/release/board-load /usr/local/bin/board-load
ENTRYPOINT ["/usr/local/bin/board-load"]
