//! `board-server --config <path>`: the relay of the online boards (collab-spike, design D7).

use board_server::{Config, run};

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
    match run(config).await {
        Ok(server) => {
            println!("board-server listening on {}", server.address);
            stopped().await;
            server.shutdown().await;
            std::process::exit(0);
        }
        Err(e) => fail(&e.to_string()),
    }
}

/// Waits for the signal TERM or INT (design D4).
async fn stopped() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{SignalKind, signal};
        let (Ok(mut term), Ok(mut int)) = (
            signal(SignalKind::terminate()),
            signal(SignalKind::interrupt()),
        ) else {
            return std::future::pending().await;
        };
        tokio::select! {
            _ = term.recv() => {}
            _ = int.recv() => {}
        }
    }
    #[cfg(not(unix))]
    {
        let _ = tokio::signal::ctrl_c().await;
    }
}

fn fail(message: &str) -> ! {
    eprintln!("{message}");
    std::process::exit(2);
}
