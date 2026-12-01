//! `ttufx mcp` (change `agent-mcp`, design D1): an MCP server over the standard streams, a
//! hand-written JSON-RPC 2.0 layer. One message per line on the input, one per line on the output,
//! nothing else on the output.

use std::io::{BufRead, Write};

use serde_json::{Value, json};

/// The protocol versions the server knows, oldest first; the last is the latest.
const VERSIONS: &[&str] = &["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"];

const PARSE_ERROR: i64 = -32700;
const INVALID_REQUEST: i64 = -32600;
const METHOD_NOT_FOUND: i64 = -32601;
const INVALID_PARAMS: i64 = -32602;

/// What a live tool's description adds: it acts on the open app and needs the live mode.
const LIVE: &str = "Acts on the open app (TimeToUnfix running) and needs the live mode: the preference \"Allow agents to control TimeToUnfix\" on, and TTUFX_TOKEN and TTUFX_SOCKET from the configuration the app shows.";

/// The schema of a window id.
fn window_schema() -> Value {
    json!({ "type": "string", "description": "The id of a window, from list_windows; the front document window when absent." })
}

/// The ten tools: the file tools, then the live tools (name, description, JSON Schema).
fn tools() -> Vec<Value> {
    let file = json!({ "type": "string", "description": "The path of a .ttufx file; give an absolute path (a relative one is read from the working folder of ttufx mcp)." });
    let commands = json!({ "type": "array", "items": { "type": "object" }, "description": "The commands, in order; `ttufx schema` (the tool schema) gives their JSON Schema." });
    let tool = |name: &str, description: String, properties: Value, required: &[&str]| {
        json!({
            "name": name,
            "description": description,
            "inputSchema": {
                "type": "object",
                "properties": properties,
                "required": required,
                "additionalProperties": false
            }
        })
    };
    vec![
        tool(
            "new",
            "Writes a new TimeToUnfix document (.ttufx) of one empty page, as `ttufx new`; never overwrites a file. Needs no app.".to_owned(),
            json!({
                "file": file,
                "lang": { "type": "string", "enum": ["fr", "en"], "description": "The language of the document." },
                "title": { "type": "string", "description": "The title of the document." }
            }),
            &["file"],
        ),
        tool(
            "apply",
            "Applies commands to a .ttufx file, in order, as `ttufx apply`: all or nothing, a failing command writes nothing. Needs no app; the app does not see the change until the file is opened again.".to_owned(),
            json!({ "file": file, "commands": commands }),
            &["file", "commands"],
        ),
        tool(
            "describe",
            "Describes a .ttufx file as a tree with its warnings on the unFIX norm, as `ttufx describe --json`. Reads only; needs no app.".to_owned(),
            json!({ "file": file }),
            &["file"],
        ),
        tool(
            "render",
            "Draws one target of a .ttufx file (a page, a frame, elements or the presentation) to PNG, SVG or PDF at `out`, as `ttufx render`, with the app installed (it starts it hidden).".to_owned(),
            json!({
                "file": file,
                "page": { "type": ["integer", "string"], "description": "A page, by its position from 1 or its name." },
                "frame": { "type": "string", "description": "A frame, by its id or its name." },
                "selectionOf": { "type": "array", "items": { "type": "string" }, "description": "Elements of one page, by their ids." },
                "presentation": { "type": "boolean", "description": "The slides of the presentation." },
                "out": { "type": "string", "description": "The output path (a folder for the presentation in PNG or SVG)." },
                "format": { "type": "string", "enum": ["png", "svg", "pdf"] },
                "scale": { "type": "integer", "minimum": 1, "maximum": 4 },
                "background": { "type": "boolean", "description": "false draws no background." },
                "app": { "type": "string", "description": "The TimeToUnfix executable, or a checkout of the project." }
            }),
            &["file", "out"],
        ),
        tool(
            "kinds",
            "Lists the kinds of elements of the command language (the unFIX vocabulary), as `ttufx kinds --json`. Needs no app.".to_owned(),
            json!({}),
            &[],
        ),
        tool(
            "schema",
            "Gives the JSON Schema of the commands, as `ttufx schema`. Needs no app.".to_owned(),
            json!({}),
            &[],
        ),
        tool(
            "list_windows",
            format!("Lists the open document windows of the app: id, title, modified, front. {LIVE}"),
            json!({}),
            &[],
        ),
        tool(
            "apply_commands",
            format!("Applies commands to the document of a window, in order, each one undo step the user sees at once; stops at the first failing command, keeping the ones before it. {LIVE}"),
            json!({ "window": window_schema(), "commands": commands }),
            &["commands"],
        ),
        tool(
            "describe_window",
            format!("Describes the document of a window as `ttufx describe --json` does, with its warnings. Reads only. {LIVE}"),
            json!({ "window": window_schema() }),
            &[],
        ),
        tool(
            "render_window",
            format!("Returns a PNG image of a page or a frame of the document of a window, the current page by default, as Export draws it. Changes nothing. {LIVE}"),
            json!({
                "window": window_schema(),
                "page": { "type": ["integer", "string"], "description": "A page, by its position from 1 or its name." },
                "frame": { "type": "string", "description": "A frame, by its id or its name." },
                "scale": { "type": "integer", "minimum": 1, "maximum": 4 }
            }),
            &[],
        ),
    ]
}

/// The names of the ten tools.
fn tool_names() -> Vec<String> {
    tools()
        .iter()
        .filter_map(|t| t["name"].as_str().map(str::to_owned))
        .collect()
}

/// A tool answer of one text content.
fn text_content(text: &str, is_error: bool) -> Value {
    json!({ "content": [{ "type": "text", "text": text }], "isError": is_error })
}

/// The state of one server: the client name the handshake gave.
#[derive(Default)]
struct Server {
    client: String,
}

/// Serves the MCP protocol until the input ends; returns the exit code (0).
pub fn serve(input: &mut dyn BufRead, output: &mut dyn Write, stderr: &mut dyn Write) -> i32 {
    let mut server = Server::default();
    let mut line = String::new();
    loop {
        line.clear();
        match input.read_line(&mut line) {
            Ok(0) => return crate::OK,
            Ok(_) => {}
            Err(e) => {
                let _ = writeln!(stderr, "ttufx mcp: cannot read the input: {e}");
                return crate::OK;
            }
        }
        if line.trim().is_empty() {
            continue;
        }
        if let Some(answer) = server.handle(line.trim())
            && writeln!(output, "{answer}")
                .and_then(|()| output.flush())
                .is_err()
        {
            return crate::OK;
        }
    }
}

fn error(id: Value, code: i64, message: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
}

fn result(id: Value, result: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "result": result })
}

impl Server {
    /// The answer to one line, or `None` for a notification.
    fn handle(&mut self, line: &str) -> Option<Value> {
        let message: Value = match serde_json::from_str(line) {
            Ok(message) => message,
            Err(e) => {
                return Some(error(
                    Value::Null,
                    PARSE_ERROR,
                    &format!("Parse error: {e}"),
                ));
            }
        };
        let Value::Object(message) = message else {
            return Some(error(
                Value::Null,
                INVALID_REQUEST,
                "Invalid request: a message is one JSON-RPC object (batches are not supported)",
            ));
        };
        let id = match message.get("id") {
            None => None,
            Some(id @ (Value::String(_) | Value::Number(_))) => Some(id.clone()),
            Some(_) => {
                return Some(error(
                    Value::Null,
                    INVALID_REQUEST,
                    "Invalid request: the id is a string or a number",
                ));
            }
        };
        let answer_id = id.clone().unwrap_or(Value::Null);
        if message.get("jsonrpc").and_then(Value::as_str) != Some("2.0") {
            return Some(error(
                answer_id,
                INVALID_REQUEST,
                "Invalid request: jsonrpc must be \"2.0\"",
            ));
        }
        let Some(method) = message.get("method").and_then(Value::as_str) else {
            return Some(error(
                answer_id,
                INVALID_REQUEST,
                "Invalid request: the method is missing",
            ));
        };
        // A notification gets no answer.
        let id = id?;
        let params = message.get("params").cloned().unwrap_or(json!({}));
        Some(match method {
            "initialize" => result(id, self.initialize(&params)),
            "ping" => result(id, json!({})),
            "tools/list" => result(id, json!({ "tools": tools() })),
            "tools/call" => match self.call(&params) {
                Ok(answer) => result(id, answer),
                Err(message) => error(id, INVALID_PARAMS, &message),
            },
            other => error(id, METHOD_NOT_FOUND, &format!("Method not found: {other}")),
        })
    }

    /// `tools/call`: the answer of a tool, or the message of a `-32602` error.
    fn call(&mut self, params: &Value) -> Result<Value, String> {
        let Some(params) = params.as_object() else {
            return Err("Invalid params: params is an object".to_owned());
        };
        let name = params.get("name").and_then(Value::as_str).unwrap_or("");
        let names = tool_names();
        if !names.iter().any(|n| n == name) {
            return Err(format!(
                "Unknown tool `{name}`: the tools are {}",
                names.join(", ")
            ));
        }
        Ok(text_content(
            &json!({ "ok": false, "error": { "code": "notImplemented", "message": "not implemented yet" } })
                .to_string(),
            true,
        ))
    }

    fn initialize(&mut self, params: &Value) -> Value {
        let asked = params.get("protocolVersion").and_then(Value::as_str);
        let version = asked
            .filter(|v| VERSIONS.contains(v))
            .unwrap_or(VERSIONS[VERSIONS.len() - 1]);
        if let Some(name) = params.pointer("/clientInfo/name").and_then(Value::as_str) {
            self.client = name.to_owned();
        }
        json!({
            "protocolVersion": version,
            "capabilities": { "tools": {} },
            "serverInfo": { "name": "ttufx", "version": crate::VERSION },
            "instructions": "TimeToUnfix: build unFIX organization diagrams. The file tools act on .ttufx files; the live tools drive the open app (live mode)."
        })
    }
}
