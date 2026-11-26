//! Helpers of the tests of the command language (change `agent-commands`, design D9): every command
//! a test applies goes through `apply`, which validates it against the JSON Schema of the language
//! before the core parses and applies it, so that the schema and the core never drift apart.

use board_core::Editor;
use board_core::commands::{COMMAND_SCHEMA, Command, CommandOutcome};
use serde_json::Value;

/// The validator of the schema the core ships.
pub fn validator() -> jsonschema::Validator {
    let schema: Value = serde_json::from_str(COMMAND_SCHEMA).expect("the schema is JSON");
    jsonschema::validator_for(&schema).expect("the schema is a valid JSON Schema")
}

/// The errors the schema finds in a command, empty when it accepts it.
pub fn schema_errors(json: &str) -> Vec<String> {
    let value: Value = serde_json::from_str(json).expect("the test command is JSON");
    validator()
        .iter_errors(&value)
        .map(|e| format!("{} at {}", e, e.instance_path()))
        .collect()
}

/// Parses a command the way a channel does (design D11): a text that is not a command becomes the
/// `invalidCommand` outcome with the message of the parser.
#[allow(clippy::result_large_err)]
pub fn parse(json: &str) -> Result<Command, CommandOutcome> {
    serde_json::from_str::<Command>(json).map_err(|e| CommandOutcome::invalid(&e.to_string()))
}

/// Applies a command that the test expects the core to take: the schema must accept it and the
/// core must parse it. Panics otherwise, so that every command test checks the schema.
pub fn apply(e: &mut Editor, json: &str) -> CommandOutcome {
    let errors = schema_errors(json);
    assert!(
        errors.is_empty(),
        "the schema refuses a command the test applies: {json}: {errors:?}"
    );
    let command = parse(json)
        .unwrap_or_else(|o| panic!("the core does not parse a command the schema accepts: {o:?}"));
    e.apply_command(command)
}

/// A command the test expects to be refused as `invalidCommand`: the schema must refuse it too.
/// Returns the outcome of the parse; the editor is not touched, as no channel sends it.
pub fn refuse(json: &str) -> CommandOutcome {
    assert!(
        !schema_errors(json).is_empty(),
        "the schema accepts a command the core refuses: {json}"
    );
    match parse(json) {
        Err(outcome) => outcome,
        Ok(command) => panic!("the core parses a command the schema refuses: {command:?}"),
    }
}

/// The plain text of a shape's text: the runs of each paragraph, paragraphs joined by a line feed.
pub fn plain(e: &Editor, id: &str) -> String {
    let text = super::get(e, id).text.clone().unwrap_or_default();
    board_core::richtext::read(&text)
        .paragraphs
        .iter()
        .map(|p| p.runs.iter().map(|r| r.text.as_str()).collect::<String>())
        .collect::<Vec<_>>()
        .join("\n")
}

/// The id of the shape a test created, as a string.
pub fn id(outcome: &CommandOutcome, index: usize) -> String {
    outcome.created[index].0.clone()
}

/// Applies a command the schema accepts as the page does, through `Input::Command`, and returns
/// the delta (its `command` outcome, its `fit` list).
pub fn delta(e: &mut Editor, json: &str) -> board_core::Delta {
    let errors = schema_errors(json);
    assert!(errors.is_empty(), "the schema refuses {json}: {errors:?}");
    let command = parse(json).unwrap_or_else(|o| panic!("not parsed: {o:?}"));
    e.handle(board_core::Input::Command {
        command: Box::new(command),
        t: 0.0,
    })
}
