//! `board-server --config <path>`: the relay of the online boards (collab-spike, design D7).

use board_server::{Config, serve};

const USAGE: &str = "usage: board-server --config <path>";

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let config = match args.as_slice() {
        [flag, path] if flag == "--config" => match std::fs::read_to_string(path) {
            Ok(text) => Config::parse(&text).unwrap_or_else(|e| fail(&format!("{path}: {e}"))),
            Err(e) => fail(&format!("{path}: {e}")),
        },
        _ => fail(USAGE),
    };
    match serve(config).await {
        Ok(address) => {
            println!("board-server listening on {address}");
            std::future::pending::<()>().await;
        }
        Err(e) => fail(&e.to_string()),
    }
}

fn fail(message: &str) -> ! {
    eprintln!("{message}");
    std::process::exit(2);
}
