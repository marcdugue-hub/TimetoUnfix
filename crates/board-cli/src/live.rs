//! The live tools of `ttufx mcp` (change `agent-mcp`, design D3 and D8): the client of the app's
//! local socket. One JSON object per line both ways; the token travels in every request; the
//! connection is opened at the first live call and kept; an event `closed` written by the app
//! before it closes says why.

use std::io::{BufRead, BufReader, Read, Write};
use std::path::Path;
use std::time::Duration;

use serde_json::{Map, Value, json};

/// The longest line the app may write (design D3).
const LINE_LIMIT: u64 = 64 * 1024 * 1024;

/// How long a request may wait for its answer (design D3).
const TIMEOUT: Duration = Duration::from_secs(60);

const NOT_CONFIGURED: &str = "The live mode is not configured: in TimeToUnfix, open the Agent skill dialog, turn on \"Allow agents to control TimeToUnfix\" (Live mode) and copy the configuration it shows, which sets TTUFX_TOKEN and TTUFX_SOCKET.";
const UNREACHABLE: &str = "TimeToUnfix is not running or does not allow agents. Open TimeToUnfix, then in the Agent skill dialog turn on \"Allow agents to control TimeToUnfix\".";
const SESSION_CLOSED: &str = "The user disconnected this agent in TimeToUnfix. Ask the user to reconnect it (restart the MCP server).";

#[cfg(unix)]
type Stream = std::os::unix::net::UnixStream;
#[cfg(windows)]
type Stream = std::fs::File;

/// An open connection to the app.
struct Connection {
    reader: BufReader<Stream>,
    writer: Stream,
}

#[cfg(unix)]
fn connect(address: &str) -> std::io::Result<Connection> {
    let stream = Stream::connect(address)?;
    stream.set_read_timeout(Some(TIMEOUT))?;
    Ok(Connection {
        reader: BufReader::new(stream.try_clone()?),
        writer: stream,
    })
}

#[cfg(windows)]
fn connect(address: &str) -> std::io::Result<Connection> {
    let stream = std::fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(address)?;
    Ok(Connection {
        reader: BufReader::new(stream.try_clone()?),
        writer: stream,
    })
}

/// An error of a live tool: its code, its message and, from the app, its other members.
type Failure = Value;

fn failure(code: &str, message: &str) -> Failure {
    json!({ "code": code, "message": message })
}

/// How an exchange ended.
enum Exchange {
    /// The answer of the request.
    Answer(Value),
    /// The connection closed, with the reason of the app's event when it wrote one.
    Closed(Option<String>),
    /// No answer in time, or a line over the limit.
    Failed(Failure),
}

/// The state of the live channel of one `ttufx mcp`.
#[derive(Default)]
pub struct Live {
    connection: Option<Connection>,
    /// The user disconnected this agent: final for this process (design D8).
    disconnected: bool,
    next_id: u64,
}

/// One text content, an error when `is_error`.
fn text(value: &Value, is_error: bool) -> Value {
    json!({ "content": [{ "type": "text", "text": value.to_string() }], "isError": is_error })
}

/// The answer of a failed live tool.
fn refused(error: Failure) -> Value {
    text(&json!({ "ok": false, "error": error }), true)
}

impl Live {
    /// The answer of a live tool (`list_windows`, `apply_commands`, `describe_window`,
    /// `render_window`) as MCP tool content.
    pub fn call(&mut self, tool: &str, arguments: &Value, client: &str) -> Value {
        let token = std::env::var("TTUFX_TOKEN").unwrap_or_default();
        let address = std::env::var("TTUFX_SOCKET").unwrap_or_default();
        if token.is_empty() || address.is_empty() {
            return refused(failure("liveModeNotConfigured", NOT_CONFIGURED));
        }
        let mut channel = Channel {
            live: self,
            token: &token,
            address: &address,
            client,
        };
        let window = arguments.get("window").cloned();
        let with_window = |mut params: Map<String, Value>| {
            if let Some(window) = &window {
                params.insert("window".to_owned(), window.clone());
            }
            Value::Object(params)
        };
        match tool {
            "list_windows" => match channel.request("listWindows", json!({})) {
                Ok(result) => text(&result, false),
                Err(error) => refused(error),
            },
            "describe_window" => match channel.request("describe", with_window(Map::new())) {
                Ok(result) => text(&result, false),
                Err(error) => refused(error),
            },
            "apply_commands" => {
                let mut commands = arguments["commands"]
                    .as_array()
                    .cloned()
                    .unwrap_or_default();
                for (index, command) in commands.iter_mut().enumerate() {
                    if let Err(error) = crate::prepare_live_command(command, Path::new(".")) {
                        return text(
                            &json!({ "ok": false, "results": [], "failed": { "index": index, "error": error } }),
                            true,
                        );
                    }
                }
                let mut params = Map::new();
                params.insert("commands".to_owned(), Value::Array(commands));
                match channel.request("apply", with_window(params)) {
                    Ok(result) => {
                        let failed = result.get("failed").filter(|f| !f.is_null()).cloned();
                        let mut answer = json!({
                            "ok": failed.is_none(),
                            "results": result.get("results").cloned().unwrap_or(json!([])),
                        });
                        if let Some(failed) = &failed {
                            answer["failed"] = failed.clone();
                        }
                        text(&answer, failed.is_some())
                    }
                    Err(error) => refused(error),
                }
            }
            "render_window" => {
                let description = match channel.request("describe", with_window(Map::new())) {
                    Ok(description) => description,
                    Err(error) => return refused(error),
                };
                let target = match target(&description, arguments) {
                    Ok(target) => target,
                    Err(error) => return refused(error),
                };
                let mut params = Map::new();
                params.insert("target".to_owned(), target);
                if let Some(scale) = arguments.get("scale") {
                    params.insert("scale".to_owned(), scale.clone());
                }
                match channel.request("render", with_window(params)) {
                    Ok(result) => json!({
                        "content": [
                            { "type": "image", "data": result["data"], "mimeType": "image/png" },
                            {
                                "type": "text",
                                "text": json!({ "width": result["width"], "height": result["height"] }).to_string()
                            }
                        ],
                        "isError": false
                    }),
                    Err(error) => refused(error),
                }
            }
            other => refused(failure(
                "unknownTool",
                &format!("unknown live tool {other}"),
            )),
        }
    }
}

/// One live call: the state, and what every request carries.
struct Channel<'a> {
    live: &'a mut Live,
    token: &'a str,
    address: &'a str,
    client: &'a str,
}

impl Channel<'_> {
    /// Sends one request and returns its result, or the error of the app or of the channel. A
    /// connection the app closed is opened again once, unless the user disconnected the agent.
    fn request(&mut self, method: &str, params: Value) -> Result<Value, Failure> {
        for attempt in 0..2 {
            if self.live.disconnected {
                return Err(failure("sessionClosed", SESSION_CLOSED));
            }
            if self.live.connection.is_none() {
                match connect(self.address) {
                    Ok(connection) => self.live.connection = Some(connection),
                    Err(_) => return Err(failure("appUnreachable", UNREACHABLE)),
                }
            }
            self.live.next_id += 1;
            let id = self.live.next_id;
            let line = json!({
                "id": id,
                "token": self.token,
                "client": self.client,
                "method": method,
                "params": params,
            });
            match self.exchange(id, &line) {
                Exchange::Answer(answer) => {
                    return if answer["ok"] == true {
                        Ok(answer.get("result").cloned().unwrap_or(Value::Null))
                    } else {
                        Err(answer
                            .get("error")
                            .cloned()
                            .unwrap_or_else(|| failure("appError", "the app gave no error")))
                    };
                }
                Exchange::Failed(error) => {
                    self.live.connection = None;
                    return Err(error);
                }
                Exchange::Closed(reason) => {
                    self.live.connection = None;
                    if reason.as_deref() == Some("disconnected") {
                        self.live.disconnected = true;
                        return Err(failure("sessionClosed", SESSION_CLOSED));
                    }
                    if attempt == 1 {
                        return Err(failure("appUnreachable", UNREACHABLE));
                    }
                }
            }
        }
        Err(failure("appUnreachable", UNREACHABLE))
    }

    /// Writes the request and reads lines until its answer, an event or the end.
    fn exchange(&mut self, id: u64, line: &Value) -> Exchange {
        let Some(connection) = self.live.connection.as_mut() else {
            return Exchange::Closed(None);
        };
        let written =
            writeln!(connection.writer, "{line}").and_then(|()| connection.writer.flush());
        loop {
            let mut text = String::new();
            let read = (&mut connection.reader)
                .take(LINE_LIMIT + 1)
                .read_line(&mut text);
            match read {
                Ok(0) => return Exchange::Closed(None),
                Ok(n) if n as u64 > LINE_LIMIT => {
                    return Exchange::Failed(failure(
                        "tooLarge",
                        "the answer of the app is over 64 MiB",
                    ));
                }
                Ok(_) => {}
                Err(e)
                    if matches!(
                        e.kind(),
                        std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut
                    ) =>
                {
                    return Exchange::Failed(failure(
                        "appTimeout",
                        "TimeToUnfix did not answer within 60 seconds.",
                    ));
                }
                Err(_) => return Exchange::Closed(None),
            }
            let Ok(message) = serde_json::from_str::<Value>(text.trim()) else {
                continue;
            };
            if message["event"] == "closed" {
                return Exchange::Closed(message["reason"].as_str().map(str::to_owned));
            }
            if written.is_ok() && message["id"] == json!(id) {
                return Exchange::Answer(message);
            }
        }
    }
}

/// The frames of a description: every element of the family `frame`, with its page name.
fn frames(description: &Value) -> Vec<(String, String, String)> {
    fn walk(elements: &[Value], page: &str, out: &mut Vec<(String, String, String)>) {
        for element in elements {
            if element["family"] == "frame" {
                out.push((
                    element["id"].as_str().unwrap_or_default().to_owned(),
                    element["label"].as_str().unwrap_or_default().to_owned(),
                    page.to_owned(),
                ));
            }
            walk(
                element["children"].as_array().map_or(&[], Vec::as_slice),
                page,
                out,
            );
        }
    }
    let mut out = Vec::new();
    for page in description["pages"].as_array().into_iter().flatten() {
        walk(
            page["elements"].as_array().map_or(&[], Vec::as_slice),
            page["name"].as_str().unwrap_or_default(),
            &mut out,
        );
    }
    out
}

/// Resolves the target of `render_window` on the description, with the codes and messages of
/// `ttufx render` (design D8): a frame by id or unique name, a page by position or unique name,
/// the current page by default.
fn target(description: &Value, arguments: &Value) -> Result<Value, Failure> {
    let pages = description["pages"].as_array().cloned().unwrap_or_default();
    let page_list = || {
        pages
            .iter()
            .enumerate()
            .map(|(i, p)| format!("{} \"{}\"", i + 1, p["name"].as_str().unwrap_or_default()))
            .collect::<Vec<_>>()
            .join(", ")
    };
    if arguments.get("page").is_some() && arguments.get("frame").is_some() {
        return Err(json!({
            "code": "invalidArguments",
            "message": "give one target: page or frame",
            "pointer": "/frame"
        }));
    }
    if let Some(frame) = arguments.get("frame").and_then(Value::as_str) {
        let all = frames(description);
        if let Some((id, _, _)) = all.iter().find(|(id, _, _)| id == frame) {
            return Ok(json!({ "type": "frame", "frameId": id }));
        }
        let named: Vec<&(String, String, String)> =
            all.iter().filter(|(_, name, _)| name == frame).collect();
        return match named.as_slice() {
            [(id, _, _)] => Ok(json!({ "type": "frame", "frameId": id })),
            [] => {
                let list = if all.is_empty() {
                    "the document holds no frame".to_owned()
                } else {
                    format!(
                        "the frames are {}",
                        all.iter()
                            .map(|(id, name, page)| format!("\"{name}\" ({id}, page \"{page}\")"))
                            .collect::<Vec<_>>()
                            .join(", ")
                    )
                };
                Err(failure(
                    "unknownFrame",
                    &format!("no frame `{frame}`: {list}"),
                ))
            }
            several => Err(failure(
                "ambiguousFrame",
                &format!(
                    "several frames are named `{frame}`: give the id of one ({})",
                    several
                        .iter()
                        .map(|(id, _, page)| format!("{id} on page \"{page}\""))
                        .collect::<Vec<_>>()
                        .join(", ")
                ),
            )),
        };
    }
    let page = match arguments.get("page") {
        None => pages
            .iter()
            .find(|p| p["current"] == true)
            .or(pages.first()),
        Some(value) => {
            let wanted = match value {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            };
            let by_position = wanted
                .parse::<usize>()
                .ok()
                .filter(|n| {
                    (1..=pages.len()).contains(n) && wanted.bytes().all(|b| b.is_ascii_digit())
                })
                .and_then(|n| pages.get(n - 1));
            match by_position {
                Some(page) => Some(page),
                None => {
                    let named: Vec<&Value> = pages.iter().filter(|p| p["name"] == wanted).collect();
                    match named.as_slice() {
                        [page] => Some(*page),
                        [] => {
                            return Err(failure(
                                "unknownPage",
                                &format!("no page `{wanted}`: the pages are {}", page_list()),
                            ));
                        }
                        _ => {
                            return Err(failure(
                                "ambiguousPage",
                                &format!(
                                    "several pages are named `{wanted}`: give the position of one ({})",
                                    page_list()
                                ),
                            ));
                        }
                    }
                }
            }
        }
    };
    let Some(page) = page else {
        return Err(failure("nothingToExport", "the document holds no page"));
    };
    let drawable = page["elements"]
        .as_array()
        .is_some_and(|e| e.iter().any(|e| e["family"] != "frame"));
    if !drawable {
        return Err(failure(
            "nothingToExport",
            &format!(
                "the page \"{}\" holds nothing to draw",
                page["name"].as_str().unwrap_or_default()
            ),
        ));
    }
    Ok(json!({ "type": "page", "pageId": page["id"] }))
}
