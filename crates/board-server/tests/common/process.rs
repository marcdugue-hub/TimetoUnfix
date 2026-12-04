//! The server as a process for the tests of `owner-auth` that read its log: the binary started
//! with a configuration file given as text, its standard output read line by line.

use std::io::{BufRead, BufReader};
use std::net::SocketAddr;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::Value;

/// A running `board-server` process and the lines of its standard output.
pub struct Process {
    child: Child,
    pub addr: SocketAddr,
    lines: Arc<Mutex<Vec<String>>>,
}

impl Process {
    /// Starts the binary with the configuration file `text` and waits for the address it listens
    /// on (its `start` event).
    pub fn start(text: &str) -> Process {
        let config = super::fresh_dir("config").join("board-server.toml");
        std::fs::write(&config, text).expect("the configuration is written");
        let mut child = Command::new(env!("CARGO_BIN_EXE_board-server"))
            .arg("--config")
            .arg(&config)
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .expect("the server starts");
        let stdout = child.stdout.take().expect("a standard output");
        let lines = Arc::new(Mutex::new(Vec::new()));
        let (found, address) = std::sync::mpsc::channel();
        {
            let lines = Arc::clone(&lines);
            std::thread::spawn(move || {
                for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                    if let Ok(value) = serde_json::from_str::<Value>(&line)
                        && value["event"] == "start"
                        && let Some(addr) = value["address"].as_str().and_then(|a| a.parse().ok())
                    {
                        let _ = found.send(addr);
                    }
                    lines.lock().expect("the lines").push(line);
                }
            });
        }
        let addr = address
            .recv_timeout(Duration::from_secs(30))
            .expect("the server says where it listens");
        Process { child, addr, lines }
    }

    /// The lines written so far.
    pub fn lines(&self) -> Vec<String> {
        self.lines.lock().expect("the lines").clone()
    }

    /// The lines written so far that parse as JSON objects of the event `event`.
    pub fn events(&self, event: &str) -> Vec<Value> {
        self.lines()
            .iter()
            .filter_map(|l| serde_json::from_str::<Value>(l).ok())
            .filter(|v| v["event"] == event)
            .collect()
    }

    /// The lines of the event `event`, waiting up to two seconds for the first one.
    pub async fn wait_events(&self, event: &str) -> Vec<Value> {
        let deadline = Instant::now() + Duration::from_secs(2);
        loop {
            let found = self.events(event);
            if !found.is_empty() || Instant::now() > deadline {
                return found;
            }
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Process {
    /// Stops the server with the signal TERM (it writes its rooms) and waits for its end.
    pub fn stop(&mut self) {
        let _ = std::process::Command::new("kill")
            .arg("-TERM")
            .arg(self.child.id().to_string())
            .status();
        let deadline = Instant::now() + Duration::from_secs(10);
        while Instant::now() < deadline {
            if let Ok(Some(_)) = self.child.try_wait() {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
