//! A line-oriented driver of `ttufx mcp` (change `agent-mcp`, design D10): it spawns the binary,
//! writes one line on its standard input and reads one line of its standard output, with a
//! timeout, so that a test never waits forever.

#![allow(dead_code)]

use std::io::{BufRead, BufReader, Read, Write};
use std::path::Path;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{Receiver, channel};
use std::time::{Duration, Instant};

use serde_json::{Value, json};

/// How long a test waits for one line.
pub const TIMEOUT: Duration = Duration::from_secs(30);

/// A running `ttufx mcp`.
pub struct Mcp {
    child: Child,
    stdin: Option<ChildStdin>,
    lines: Receiver<String>,
    stderr: Receiver<String>,
    next_id: u64,
}

impl Mcp {
    /// Starts `ttufx mcp` in `dir`, its environment changed by `env` (a value sets a variable,
    /// `None` removes it).
    pub fn start(dir: &Path, env: &[(&str, Option<&str>)]) -> Self {
        Self::start_args(dir, &["mcp"], env)
    }

    /// Starts `ttufx` with `args` in `dir`.
    pub fn start_args(dir: &Path, args: &[&str], env: &[(&str, Option<&str>)]) -> Self {
        let mut command = Command::new(env!("CARGO_BIN_EXE_ttufx"));
        command
            .args(args)
            .current_dir(dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        for (name, value) in env {
            match value {
                Some(value) => command.env(name, value),
                None => command.env_remove(name),
            };
        }
        let mut child = command.spawn().expect("ttufx starts");
        let stdin = child.stdin.take();
        let stdout = child.stdout.take().expect("stdout");
        let (send, lines) = channel();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                let Ok(line) = line else { break };
                if send.send(line).is_err() {
                    break;
                }
            }
        });
        let mut err = child.stderr.take().expect("stderr");
        let (send_err, stderr) = channel();
        std::thread::spawn(move || {
            let mut text = String::new();
            let _ = err.read_to_string(&mut text);
            let _ = send_err.send(text);
        });
        Self {
            child,
            stdin,
            lines,
            stderr,
            next_id: 100,
        }
    }

    /// Writes one line on the standard input.
    pub fn send(&mut self, line: &str) {
        let stdin = self.stdin.as_mut().expect("the input is open");
        writeln!(stdin, "{line}").expect("a line written");
        stdin.flush().expect("flushed");
    }

    /// Writes a JSON value as one line.
    pub fn send_json(&mut self, value: &Value) {
        self.send(&value.to_string());
    }

    /// The next line of the standard output, or `None` when none comes within `timeout` or the
    /// output ended.
    pub fn try_line(&mut self, timeout: Duration) -> Option<String> {
        self.lines.recv_timeout(timeout).ok()
    }

    /// The next line of the standard output as JSON; panics when none comes.
    pub fn read(&mut self) -> Value {
        let Some(line) = self.try_line(TIMEOUT) else {
            let status = self.child.try_wait().ok().flatten();
            panic!(
                "ttufx mcp wrote no answer (status {status:?}); stderr: {}",
                self.stderr_now()
            );
        };
        serde_json::from_str(&line)
            .unwrap_or_else(|e| panic!("the answer is not JSON ({e}): {line}"))
    }

    /// What the standard error held, once the process ended (empty when it still runs).
    fn stderr_now(&mut self) -> String {
        self.stderr
            .recv_timeout(Duration::from_millis(500))
            .unwrap_or_default()
    }

    /// Sends a request and returns its answer, checking its id.
    pub fn request(&mut self, method: &str, params: Value) -> Value {
        self.next_id += 1;
        let id = self.next_id;
        self.send_json(&json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params }));
        let answer = self.read();
        assert_eq!(answer["id"], json!(id), "the answer of {method}: {answer}");
        answer
    }

    /// `initialize` with the client name `client`, then `notifications/initialized`.
    pub fn initialize(&mut self, client: &str) -> Value {
        let answer = self.request(
            "initialize",
            json!({
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": { "name": client, "version": "1.0.0" }
            }),
        );
        self.send(r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#);
        answer
    }

    /// `tools/call` of `name` with `arguments`; returns the whole answer.
    pub fn call(&mut self, name: &str, arguments: Value) -> Value {
        self.request(
            "tools/call",
            json!({ "name": name, "arguments": arguments }),
        )
    }

    /// The result of a tool call that has one text content: whether it is an error, and the
    /// text parsed as JSON.
    pub fn call_json(&mut self, name: &str, arguments: Value) -> (bool, Value) {
        let answer = self.call(name, arguments);
        let result = answer
            .get("result")
            .unwrap_or_else(|| panic!("no result for {name}: {answer}"));
        let is_error = result["isError"].as_bool().unwrap_or(false);
        let text = result["content"][0]["text"]
            .as_str()
            .unwrap_or_else(|| panic!("no text content for {name}: {answer}"));
        let value = serde_json::from_str(text)
            .unwrap_or_else(|e| panic!("the text of {name} is not JSON ({e}): {text}"));
        (is_error, value)
    }

    /// Whether the process still runs.
    pub fn running(&mut self) -> bool {
        self.child.try_wait().expect("the status").is_none()
    }

    /// Closes the standard input and waits for the end (at most `TIMEOUT`); returns the exit
    /// code and the lines of the standard output not read yet.
    pub fn close(mut self) -> (Option<i32>, Vec<String>) {
        drop(self.stdin.take());
        let start = Instant::now();
        let code = loop {
            if let Some(status) = self.child.try_wait().expect("the status") {
                break status.code();
            }
            if start.elapsed() > TIMEOUT {
                let _ = self.child.kill();
                break None;
            }
            std::thread::sleep(Duration::from_millis(20));
        };
        let mut rest = Vec::new();
        while let Some(line) = self.try_line(Duration::from_millis(500)) {
            rest.push(line);
        }
        (code, rest)
    }
}

impl Drop for Mcp {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

/// What the stand-in of the app does after a request: write a line, or close the connection.
#[cfg(unix)]
pub enum Reply {
    Line(Value),
    Close,
}

/// A stand-in for the app on a Unix socket (design D10): it records every request with the
/// number of its connection (from 0) and answers what `reply` says.
#[cfg(unix)]
pub struct StandIn {
    pub path: std::path::PathBuf,
    requests: Receiver<(usize, Value)>,
}

#[cfg(unix)]
impl StandIn {
    pub fn start(
        path: std::path::PathBuf,
        reply: impl Fn(usize, &Value) -> Vec<Reply> + Send + Sync + 'static,
    ) -> Self {
        use std::os::unix::net::UnixListener;
        use std::sync::Arc;
        let listener = UnixListener::bind(&path).expect("the stand-in listens");
        let (send, requests) = channel();
        let reply = Arc::new(reply);
        std::thread::spawn(move || {
            for (n, stream) in listener.incoming().enumerate() {
                let Ok(stream) = stream else { break };
                let send = send.clone();
                let reply = Arc::clone(&reply);
                std::thread::spawn(move || {
                    let mut writer = stream.try_clone().expect("a writer");
                    for line in BufReader::new(stream).lines() {
                        let Ok(line) = line else { break };
                        let request: Value = serde_json::from_str(&line).expect("a JSON request");
                        let _ = send.send((n, request.clone()));
                        for answer in reply(n, &request) {
                            match answer {
                                Reply::Line(value) => {
                                    let _ = writeln!(writer, "{value}");
                                    let _ = writer.flush();
                                }
                                Reply::Close => {
                                    let _ = writer.shutdown(std::net::Shutdown::Both);
                                    return;
                                }
                            }
                        }
                    }
                });
            }
        });
        Self { path, requests }
    }

    /// The next request the stand-in received, with the number of its connection.
    pub fn next(&self) -> (usize, Value) {
        self.requests
            .recv_timeout(TIMEOUT)
            .expect("the stand-in received a request")
    }

    /// Every request received so far, without waiting.
    pub fn received(&self) -> Vec<(usize, Value)> {
        self.requests.try_iter().collect()
    }
}
