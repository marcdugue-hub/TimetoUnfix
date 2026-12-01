//! The MCP server of `ttufx mcp` (spec `agent-mcp`): the protocol, the list of tools, the file
//! tools and the `ttufx` side of the live tools.

mod common;

use common::mcp::Mcp;
use common::{TempDir, package_version};
use serde_json::{Value, json};

/// The MCP server speaks JSON-RPC over its standard streams › Initialize names the server and its
/// tools capability
#[test]
fn initialize_names_the_server_and_its_tools_capability() {
    let dir = TempDir::new("mcp-init");
    let mut mcp = Mcp::start(dir.path(), &[]);
    let answer = mcp.initialize("test-agent");
    assert_eq!(answer["jsonrpc"], "2.0", "{answer}");
    let result = &answer["result"];
    assert_eq!(result["protocolVersion"], "2025-06-18", "{answer}");
    assert_eq!(result["serverInfo"]["name"], "ttufx", "{answer}");
    assert_eq!(
        result["serverInfo"]["version"],
        json!(package_version()),
        "{answer}"
    );
    assert!(result["capabilities"]["tools"].is_object(), "{answer}");
    // Nothing is written for the notification: the next line answers the ping.
    let ping = mcp.request("ping", json!({}));
    assert_eq!(ping["result"], json!({}), "{ping}");
}

/// The MCP server speaks JSON-RPC over its standard streams › An unknown protocol version gets the
/// latest known one
#[test]
fn an_unknown_protocol_version_gets_the_latest_known_one() {
    let dir = TempDir::new("mcp-version");
    let mut mcp = Mcp::start(dir.path(), &[]);
    let answer = mcp.request(
        "initialize",
        json!({
            "protocolVersion": "1999-01-01",
            "capabilities": {},
            "clientInfo": { "name": "old-agent", "version": "0" }
        }),
    );
    assert_eq!(
        answer["result"]["protocolVersion"], "2025-11-25",
        "{answer}"
    );
}

/// The MCP server speaks JSON-RPC over its standard streams › A malformed request is answered and
/// the server goes on
#[test]
fn a_malformed_request_is_answered_and_the_server_goes_on() {
    let dir = TempDir::new("mcp-malformed");
    let mut mcp = Mcp::start(dir.path(), &[]);
    mcp.send(r#"{"jsonrpc":"2.0","id":1,"method":"#);
    let error = mcp.read();
    assert_eq!(error["error"]["code"], -32700, "{error}");
    assert_eq!(error["id"], Value::Null, "{error}");
    assert!(error.get("id").is_some(), "the id null is written: {error}");
    mcp.send(r#"{"jsonrpc":"2.0","id":2,"method":"ping"}"#);
    let ping = mcp.read();
    assert_eq!(ping["id"], 2, "{ping}");
    assert_eq!(ping["result"], json!({}), "{ping}");
    assert!(mcp.running(), "the server stopped");
}

/// The MCP server speaks JSON-RPC over its standard streams: a message that is not a JSON-RPC
/// request is answered with -32600 (the requirement), a batch too, and the server goes on.
#[test]
fn a_message_that_is_not_a_request_is_refused() {
    let dir = TempDir::new("mcp-invalid");
    let mut mcp = Mcp::start(dir.path(), &[]);
    for line in [
        r#"{"jsonrpc":"1.0","id":3,"method":"ping"}"#,
        r#"{"jsonrpc":"2.0","id":4}"#,
        r#"[{"jsonrpc":"2.0","id":5,"method":"ping"}]"#,
        r#""ping""#,
    ] {
        mcp.send(line);
        let answer = mcp.read();
        assert_eq!(answer["error"]["code"], -32600, "{line}: {answer}");
    }
    let ping = mcp.request("ping", json!({}));
    assert_eq!(ping["result"], json!({}), "{ping}");
}

/// The MCP server speaks JSON-RPC over its standard streams › An unknown method is refused
#[test]
fn an_unknown_method_is_refused() {
    let dir = TempDir::new("mcp-method");
    let mut mcp = Mcp::start(dir.path(), &[]);
    mcp.initialize("test-agent");
    mcp.send(r#"{"jsonrpc":"2.0","id":"x-7","method":"resources/explode","params":{}}"#);
    let answer = mcp.read();
    assert_eq!(answer["error"]["code"], -32601, "{answer}");
    assert_eq!(answer["id"], "x-7", "{answer}");
}

/// The MCP server speaks JSON-RPC over its standard streams › The end of the input ends the server
#[test]
fn the_end_of_the_input_ends_the_server() {
    let dir = TempDir::new("mcp-end");
    let mut mcp = Mcp::start(dir.path(), &[]);
    let answer = mcp.initialize("test-agent");
    assert_eq!(answer["result"]["serverInfo"]["name"], "ttufx", "{answer}");
    let (code, rest) = mcp.close();
    assert_eq!(code, Some(0), "the exit code");
    for line in rest {
        let value: Value = serde_json::from_str(&line)
            .unwrap_or_else(|e| panic!("not a JSON-RPC line ({e}): {line}"));
        assert_eq!(value["jsonrpc"], "2.0", "{line}");
    }
}

/// The file tools, then the live tools.
const FILE_TOOLS: [&str; 6] = ["new", "apply", "describe", "render", "kinds", "schema"];
const LIVE_TOOLS: [&str; 4] = [
    "list_windows",
    "apply_commands",
    "describe_window",
    "render_window",
];

/// The MCP server lists its file tools and its live tools › Tools/list lists the ten tools
#[test]
fn tools_list_lists_the_ten_tools() {
    let dir = TempDir::new("mcp-list");
    let mut mcp = Mcp::start(dir.path(), &[]);
    mcp.initialize("test-agent");
    let answer = mcp.request("tools/list", json!({}));
    let tools = answer["result"]["tools"]
        .as_array()
        .unwrap_or_else(|| panic!("no list of tools: {answer}"));
    assert_eq!(tools.len(), 10, "{answer}");
    let mut names: Vec<&str> = tools.iter().filter_map(|t| t["name"].as_str()).collect();
    names.sort_unstable();
    let mut expected: Vec<&str> = FILE_TOOLS
        .iter()
        .chain(LIVE_TOOLS.iter())
        .copied()
        .collect();
    expected.sort_unstable();
    assert_eq!(names, expected, "{answer}");
    for tool in tools {
        let description = tool["description"].as_str().unwrap_or_default();
        assert!(!description.trim().is_empty(), "no description: {tool}");
        assert_eq!(tool["inputSchema"]["type"], "object", "{tool}");
        let name = tool["name"].as_str().unwrap_or_default();
        if LIVE_TOOLS.contains(&name) {
            assert!(
                description.contains("live mode") && description.contains("open app"),
                "the live tool {name} does not name the live mode and the open app: {description}"
            );
        }
    }
}

/// Starts `ttufx mcp` in `dir` and initializes it.
fn started(dir: &TempDir) -> Mcp {
    let mut mcp = Mcp::start(dir.path(), &[]);
    mcp.initialize("test-agent");
    mcp
}

/// The JSON of `ttufx <args>` run in `dir`.
fn cli_json(dir: &TempDir, args: &[&str]) -> Value {
    let out = common::run_in(dir.path(), args, None);
    assert_eq!(out.code, 0, "{args:?}: {out:?}");
    out.json()
}

/// The file tools behave as the subcommands of the same name › New, apply and describe build a
/// Base through the file tools (a Base holding a Platform Crew, `unfix/03-crews.md`)
#[test]
fn new_apply_and_describe_build_a_base_through_the_file_tools() {
    let dir = TempDir::new("mcp-file-tools");
    let mut mcp = started(&dir);
    let file = dir.join("plan.ttufx");
    let file = file.to_str().expect("a path");
    let (is_error, created) = mcp.call_json("new", json!({ "file": file }));
    assert!(!is_error, "new: {created}");
    assert_eq!(created["ok"], true, "{created}");
    let command = json!({
        "op": "create",
        "kind": "base",
        "label": "Acme",
        "children": [{ "kind": "crewPlatform", "label": "Platform" }]
    });
    let (is_error, applied) = mcp.call_json(
        "apply",
        json!({ "file": file, "commands": common::valid(&[command]) }),
    );
    assert!(!is_error, "apply: {applied}");
    let results = applied["results"].as_array().expect("results");
    assert_eq!(results.len(), 1, "{applied}");
    let ids: Vec<&str> = results[0]["created"]
        .as_array()
        .expect("created")
        .iter()
        .map(|v| v.as_str().expect("an id"))
        .collect();
    assert_eq!(ids.len(), 2, "{applied}");
    let (is_error, description) = mcp.call_json("describe", json!({ "file": file }));
    assert!(!is_error, "describe: {description}");
    let base = &description["pages"][0]["elements"][0];
    assert_eq!(base["kind"], "base", "{description}");
    assert_eq!(base["label"], "Acme", "{description}");
    assert_eq!(base["id"], ids[0], "{description}");
    assert_eq!(base["children"][0]["kind"], "crewPlatform", "{description}");
    assert_eq!(base["children"][0]["id"], ids[1], "{description}");
}

/// The file tools behave as the subcommands of the same name › A failing apply of the file tool
/// leaves the file as it was
#[test]
fn a_failing_apply_of_the_file_tool_leaves_the_file_as_it_was() {
    let dir = TempDir::new("mcp-file-fail");
    cli_json(&dir, &["new", "plan.ttufx", "--json"]);
    let before = common::bytes(&dir.join("plan.ttufx"));
    let mut mcp = started(&dir);
    let commands = common::valid(&[
        json!({"op": "create", "kind": "postIt", "text": "Note"}),
        json!({"op": "create", "kind": "crewPlatform", "label": "Payments", "in": "Note"}),
        json!({"op": "create", "kind": "base", "label": "Other"}),
    ])
    .to_vec();
    let (is_error, answer) = mcp.call_json(
        "apply",
        json!({ "file": "plan.ttufx", "commands": commands }),
    );
    assert!(is_error, "{answer}");
    assert_eq!(answer["failed"]["index"], 1, "{answer}");
    assert_eq!(
        answer["failed"]["error"]["code"], "notAContainer",
        "{answer}"
    );
    assert_eq!(common::bytes(&dir.join("plan.ttufx")), before);
    assert_eq!(dir.names(), ["plan.ttufx"]);
}

/// The file tools behave as the subcommands of the same name › Kinds and schema answer the
/// vocabulary and the language
#[test]
fn kinds_and_schema_answer_the_vocabulary_and_the_language() {
    let dir = TempDir::new("mcp-kinds");
    let mut mcp = started(&dir);
    let (is_error, kinds) = mcp.call_json("kinds", json!({}));
    assert!(!is_error, "{kinds}");
    assert_eq!(kinds, cli_json(&dir, &["kinds", "--json"]));
    let (is_error, schema) = mcp.call_json("schema", json!({}));
    assert!(!is_error, "{schema}");
    assert_eq!(schema, cli_json(&dir, &["schema"]));
}

/// The file tools behave as the subcommands of the same name › An unknown tool is refused
#[test]
fn an_unknown_tool_is_refused() {
    let dir = TempDir::new("mcp-unknown-tool");
    let mut mcp = started(&dir);
    let answer = mcp.call("explode", json!({}));
    assert_eq!(answer["error"]["code"], -32602, "{answer}");
    let message = answer["error"]["message"].as_str().unwrap_or_default();
    for name in FILE_TOOLS.iter().chain(LIVE_TOOLS.iter()) {
        assert!(
            message.contains(name),
            "the message does not name {name}: {message}"
        );
    }
}

/// The file tools behave as the subcommands of the same name › Arguments of the wrong shape are
/// refused
#[test]
fn arguments_of_the_wrong_shape_are_refused() {
    let dir = TempDir::new("mcp-wrong-shape");
    let mut mcp = started(&dir);
    let (is_error, answer) = mcp.call_json(
        "apply",
        json!({ "file": "plan.ttufx", "commands": "create a base" }),
    );
    assert!(is_error, "{answer}");
    assert_eq!(answer["ok"], false, "{answer}");
    assert_eq!(answer["error"]["code"], "invalidArguments", "{answer}");
    assert_eq!(answer["error"]["pointer"], "/commands", "{answer}");
    assert!(
        answer["error"]["message"]
            .as_str()
            .unwrap_or_default()
            .contains("commands"),
        "{answer}"
    );
    // An unknown member and a missing one are refused too.
    let (is_error, answer) = mcp.call_json("describe", json!({ "file": "plan.ttufx", "x": 1 }));
    assert!(is_error, "{answer}");
    assert_eq!(answer["error"]["code"], "invalidArguments", "{answer}");
    let (is_error, answer) = mcp.call_json("new", json!({}));
    assert!(is_error, "{answer}");
    assert_eq!(answer["error"]["code"], "invalidArguments", "{answer}");
    assert_eq!(answer["error"]["pointer"], "/file", "{answer}");
    assert!(dir.names().is_empty(), "files written: {:?}", dir.names());
}

/// The file tools behave as the subcommands of the same name › File tools need no app and no token
#[test]
fn file_tools_need_no_app_and_no_token() {
    let dir = TempDir::new("mcp-no-token");
    let mut mcp = Mcp::start(
        dir.path(),
        &[
            ("TTUFX_TOKEN", None),
            ("TTUFX_SOCKET", None),
            ("TTUFX_APP", None),
        ],
    );
    mcp.initialize("test-agent");
    let (is_error, answer) = mcp.call_json("new", json!({ "file": "plan.ttufx" }));
    assert!(!is_error, "{answer}");
    let (is_error, answer) = mcp.call_json("describe", json!({ "file": "plan.ttufx" }));
    assert!(!is_error, "{answer}");
    assert_eq!(answer["pages"][0]["name"], "Page 1", "{answer}");
}
