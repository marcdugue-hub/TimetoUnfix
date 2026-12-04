//! `board-server --config <path>`: the relay of the online boards (collab-spike, design D7).

use board_server::{Config, run};

const USAGE: &str = "usage: board-server --config <path>\n       board-server link --config <path> <board> <guest|reader>";

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    // The operator's link (change `guest-links`, design D7b): the token alone on stdout.
    if let [command, flag, path, board, kind] = args.as_slice()
        && command == "link"
        && flag == "--config"
    {
        link(path, board, kind);
    }
    let config = match args.as_slice() {
        [flag, path] if flag == "--config" => match read_or_write_example(path) {
            Ok(text) => Config::parse(&text).unwrap_or_else(|e| fail(&format!("{path}: {e}"))),
            Err(e) => fail(&format!("{path}: {e}")),
        },
        _ => fail(USAGE),
    };
    match run(config).await {
        Ok(server) => {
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

/// The text of the configuration file `path`; when it does not exist, the example is written there
/// and used (design D8), so that the operator edits it in the volume.
fn read_or_write_example(path: &str) -> std::io::Result<String> {
    if !std::path::Path::new(path).exists() {
        std::fs::write(path, board_server::EXAMPLE)?;
    }
    std::fs::read_to_string(path)
}

/// `board-server link --config <path> <board> <guest|reader>`: prints the token of that link and
/// exits 0; anything else prints the usage and exits 2.
fn link(path: &str, board: &str, kind: &str) -> ! {
    if kind != "guest" && kind != "reader" {
        fail(USAGE);
    }
    let config = match std::fs::read_to_string(path) {
        Ok(text) => Config::parse(&text).unwrap_or_else(|_| fail(USAGE)),
        Err(_) => fail(USAGE),
    };
    match board_server::operator_link(&config, board, kind) {
        Ok(token) => {
            println!("{token}");
            std::process::exit(0);
        }
        Err(e) => fail(&e.to_string()),
    }
}

fn fail(message: &str) -> ! {
    eprintln!("{message}");
    std::process::exit(2);
}
