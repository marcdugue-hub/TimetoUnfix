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
        let arguments = params.get("arguments").cloned().unwrap_or(json!({}));
        let schema = tools()
            .into_iter()
            .find(|t| t["name"] == name)
            .map(|t| t["inputSchema"].clone())
            .unwrap_or_default();
        if let Err((pointer, message)) = check_arguments(&arguments, &schema) {
            return Ok(text_content(
                &json!({
                    "ok": false,
                    "error": { "code": "invalidArguments", "message": message, "pointer": pointer }
                })
                .to_string(),
                true,
            ));
        }
        Ok(match name {
            "new" | "apply" | "describe" | "render" | "kinds" | "schema" => {
                file_tool(name, &arguments)
            }
            _ => text_content(
                &json!({ "ok": false, "error": { "code": "notImplemented", "message": "not implemented yet" } })
                    .to_string(),
                true,
            ),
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

/// Checks the arguments of a tool against its `inputSchema` (design D2): an object, every member
/// known and of its type (enumerations and bounds included), every required member present.
/// Returns the pointer of the first fault and its message.
fn check_arguments(arguments: &Value, schema: &Value) -> Result<(), (String, String)> {
    let Some(arguments) = arguments.as_object() else {
        return Err((String::new(), "the arguments are a JSON object".to_owned()));
    };
    let properties = schema["properties"]
        .as_object()
        .cloned()
        .unwrap_or_default();
    for (name, value) in arguments {
        let pointer = format!("/{name}");
        let Some(property) = properties.get(name) else {
            let known: Vec<&str> = properties.keys().map(String::as_str).collect();
            return Err((
                pointer,
                format!(
                    "unknown argument `{name}`; the arguments are: {}",
                    if known.is_empty() {
                        "none".to_owned()
                    } else {
                        known.join(", ")
                    }
                ),
            ));
        };
        check_value(value, property).map_err(|m| (pointer, format!("`{name}` {m}")))?;
    }
    for required in schema["required"].as_array().into_iter().flatten() {
        let Some(required) = required.as_str() else {
            continue;
        };
        if !arguments.contains_key(required) {
            return Err((
                format!("/{required}"),
                format!("the argument `{required}` is missing"),
            ));
        }
    }
    Ok(())
}

/// Checks one value against the type, `enum`, bounds and `items` of its schema.
fn check_value(value: &Value, schema: &Value) -> Result<(), String> {
    let types: Vec<&str> = match &schema["type"] {
        Value::String(t) => vec![t.as_str()],
        Value::Array(list) => list.iter().filter_map(Value::as_str).collect(),
        _ => Vec::new(),
    };
    let fits = |t: &str| match t {
        "string" => value.is_string(),
        "integer" => value.is_i64() || value.is_u64(),
        "boolean" => value.is_boolean(),
        "array" => value.is_array(),
        "object" => value.is_object(),
        _ => true,
    };
    if !types.is_empty() && !types.iter().any(|t| fits(t)) {
        return Err(format!("must be of type {}", types.join(" or ")));
    }
    if let Some(choices) = schema["enum"].as_array()
        && !choices.contains(value)
    {
        let list: Vec<String> = choices.iter().map(Value::to_string).collect();
        return Err(format!("must be one of {}", list.join(", ")));
    }
    if let Some(n) = value.as_i64()
        && (schema["minimum"].as_i64().is_some_and(|min| n < min)
            || schema["maximum"].as_i64().is_some_and(|max| n > max))
    {
        return Err(format!(
            "must be between {} and {}",
            schema["minimum"], schema["maximum"]
        ));
    }
    if let (Some(items), Some(list)) = (schema.get("items"), value.as_array()) {
        for (i, item) in list.iter().enumerate() {
            check_value(item, items).map_err(|m| format!("item {i} {m}"))?;
        }
    }
    Ok(())
}

/// The text of a string or number argument.
fn text_of(value: &Value) -> String {
    match value {
        Value::String(s) => s.clone(),
        other => other.to_string(),
    }
}

/// Runs a file tool as its subcommand with `--json` and in-memory streams (design D2).
fn file_tool(name: &str, arguments: &Value) -> Value {
    let get = |member: &str| arguments.get(member).map(text_of);
    let mut args: Vec<String> = vec![name.to_owned()];
    let mut stdin = Vec::new();
    match name {
        "new" => {
            args.extend(get("file"));
            if let Some(lang) = get("lang") {
                args.extend(["--lang".to_owned(), lang]);
            }
            if let Some(title) = get("title") {
                args.extend(["--title".to_owned(), title]);
            }
        }
        "apply" => {
            args.extend(get("file"));
            args.push("-".to_owned());
            stdin = arguments["commands"].to_string().into_bytes();
        }
        "describe" => args.extend(get("file")),
        "render" => {
            args.extend(get("file"));
            if let Some(page) = get("page") {
                args.extend(["--page".to_owned(), page]);
            }
            if let Some(frame) = get("frame") {
                args.extend(["--frame".to_owned(), frame]);
            }
            if let Some(ids) = arguments.get("selectionOf").and_then(Value::as_array) {
                let ids: Vec<String> = ids.iter().map(text_of).collect();
                args.extend(["--selection-of".to_owned(), ids.join(",")]);
            }
            if arguments.get("presentation") == Some(&Value::Bool(true)) {
                args.push("--presentation".to_owned());
            }
            if let Some(out) = get("out") {
                args.extend(["--out".to_owned(), out]);
            }
            if let Some(format) = get("format") {
                args.extend(["--format".to_owned(), format]);
            }
            if let Some(scale) = get("scale") {
                args.extend(["--scale".to_owned(), scale]);
            }
            if arguments.get("background") == Some(&Value::Bool(false)) {
                args.push("--no-background".to_owned());
            }
            if let Some(app) = get("app") {
                args.extend(["--app".to_owned(), app]);
            }
        }
        _ => {}
    }
    // `schema` always prints JSON and takes no --json.
    if name != "schema" {
        args.push("--json".to_owned());
    }
    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    let code = crate::run(&args, &mut stdin.as_slice(), &mut stdout, &mut stderr);
    let out = String::from_utf8_lossy(&stdout);
    let text = if out.trim().is_empty() {
        String::from_utf8_lossy(&stderr).trim().to_owned()
    } else {
        out.trim().to_owned()
    };
    text_content(&text, code != crate::OK)
}
