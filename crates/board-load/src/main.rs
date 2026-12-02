//! `board-load`: simulates participants moving shapes on one board of `board-server`
//! (collab-spike, design D9).

const USAGE: &str = "usage: board-load --url <ws://host:port/board/name> [--clients 20] [--rate 20] [--duration 180] [--delay-ms 0]";

fn main() {
    eprintln!("{USAGE}");
    std::process::exit(2);
}
