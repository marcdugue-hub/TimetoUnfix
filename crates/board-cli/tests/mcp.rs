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
