//! The live tools of `ttufx mcp` (change `agent-mcp`, design D3 and D8): the client of the app's
//! local socket.

use serde_json::Value;

/// The state of the live channel of one `ttufx mcp`.
#[derive(Default)]
pub struct Live {}

impl Live {
    /// The answer of a live tool (`list_windows`, `apply_commands`, `describe_window`,
    /// `render_window`) as MCP tool content.
    pub fn call(&mut self, _tool: &str, _arguments: &Value, _client: &str) -> Value {
        todo!("live tools")
    }
}
