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
            "tools/list" => result(id, json!({ "tools": [] })),
            other => error(id, METHOD_NOT_FOUND, &format!("Method not found: {other}")),
        })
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
