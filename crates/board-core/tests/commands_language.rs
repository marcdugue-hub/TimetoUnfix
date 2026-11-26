//! The command language: what a command is, how a failed one changes nothing, and the JSON Schema
//! that describes it (change `agent-commands`, spec `agent-commands`).

mod common;

use board_core::Editor;
use board_core::commands::{Command, ErrorCode};
use common::commands::{apply, parse, plain, refuse, schema_errors};
use common::*;

// ------------------------------------------------------------ A command is a JSON object applied by the core

/// A command is a JSON object applied by the core › A create returns the id of the created element
#[test]
fn a_create_returns_the_id_of_the_created_element() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 1);
    assert!(o.changed.is_empty() && o.deleted.is_empty(), "{o:?}");
    let id = o.created[0].0.clone();
    assert_eq!(ids(&e), vec![id.clone()]);
    assert_eq!(get(&e, &id).kind.as_str(), "base");
    assert_eq!(plain(&e, &id), "Acme");
}

/// A command is a JSON object applied by the core › A command with an unknown op is refused
#[test]
fn a_command_with_an_unknown_op_is_refused() {
    let e = editor(vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))]);
    let before = e.document().clone();
    let o = refuse(r#"{"op":"explode","target":"Acme"}"#);
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidCommand);
    for op in ["create", "set", "move", "resize", "delete"] {
        assert!(error.message.contains(op), "{}", error.message);
    }
    assert_eq!(e.document(), &before);
}

/// A command is a JSON object applied by the core › A command with a missing member is refused
#[test]
fn a_command_with_a_missing_member_is_refused() {
    let e = editor(vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))]);
    let before = e.document().clone();
    let o = refuse(r#"{"op":"move","to":{"x":0,"y":0}}"#);
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidCommand);
    assert!(error.message.contains("target"), "{}", error.message);
    assert_eq!(e.document(), &before);
}

/// A command is a JSON object applied by the core › A command acts on the current page
#[test]
fn a_command_acts_on_the_current_page() {
    let mut e = two_pages();
    switch(&mut e, "page-5");
    let first_before = page_ids(&e, "page-0");
    let o = apply(&mut e, r#"{"op":"create","kind":"base"}"#);
    assert!(o.ok, "{o:?}");
    let created = o.created[0].0.clone();
    assert!(page_ids(&e, "page-5").contains(&created));
    assert_eq!(page_ids(&e, "page-0"), first_before);
    assert_eq!(current(&e), "page-5");
}

// ------------------------------------------------------------ The language is described by a JSON Schema

/// One sample of each operation. The match is exhaustive: a new operation without a sample, and so
/// without a branch of the schema checked here, does not compile.
fn sample(command: &Command) -> &'static str {
    match command {
        Command::Create(_) => r#"{"op":"create","kind":"base","label":"Acme"}"#,
        Command::Set { .. } => r#"{"op":"set","target":"Acme","label":"Beta"}"#,
        Command::Move { .. } => r#"{"op":"move","target":"Acme","by":{"dx":10,"dy":0}}"#,
        Command::Resize { .. } => r#"{"op":"resize","target":"Acme","size":{"w":500,"h":480}}"#,
        Command::Delete { .. } => r#"{"op":"delete","target":"Acme"}"#,
    }
}

const SAMPLES: [&str; 5] = [
    r#"{"op":"create","kind":"base","label":"Acme"}"#,
    r#"{"op":"set","target":"Acme","label":"Beta"}"#,
    r#"{"op":"move","target":"Acme","by":{"dx":10,"dy":0}}"#,
    r#"{"op":"resize","target":"Acme","size":{"w":500,"h":480}}"#,
    r#"{"op":"delete","target":"Acme"}"#,
];

/// The language is described by a JSON Schema › The schema names every operation
#[test]
fn the_schema_names_every_operation() {
    for json in SAMPLES {
        let command = parse(json).unwrap_or_else(|o| panic!("{json}: {o:?}"));
        assert_eq!(sample(&command), json, "one sample per operation");
        assert!(
            schema_errors(json).is_empty(),
            "{json}: {:?}",
            schema_errors(json)
        );
    }
    assert!(!schema_errors(r#"{"op":"explode"}"#).is_empty());
    assert!(!schema_errors(r#"{"op":"explode","target":"Acme"}"#).is_empty());
}

/// The language is described by a JSON Schema › The schema validates every command of the tests
#[test]
fn the_schema_validates_every_command_of_the_tests() {
    // One command of each operation with every optional member set: the schema accepts them all,
    // through the helper that every command test uses.
    let full = [
        r##"{"op":"create","kind":"crewPlatform","label":"Payments","format":"plain","in":"Acme","at":{"x":10,"y":20},"size":{"w":452,"h":44},"marker":false,"lead":false,"face":"cowboy-hat-face","number":1,"members":[{"label":"Ana","lead":true,"face":"robot-01","kind":"avatar"}],"children":[{"kind":"starDisruption","text":"**x**","format":"markdown","members":2}],"card":{"deck":"crew-types","file":"101.png"},"language":"fr","picture":{"asset":"abc","w":10,"h":12}}"##,
        r##"{"op":"set","target":"Acme","text":"Body","format":"markdown","kind":"baseLooselyAligned","fill":"#0a7f5c","textColor":{"slot":2},"iconFill":null,"fontSize":"auto","lead":true,"face":"robot-01","number":3}"##,
        r#"{"op":"set","target":"Acme","label":"Beta","fontSize":20}"#,
        r#"{"op":"move","target":"Acme/Payments","to":{"x":0,"y":10},"in":"Beta"}"#,
        r#"{"op":"move","target":"Acme","by":{"dx":-5,"dy":5}}"#,
        r#"{"op":"resize","target":"crewBar-3","size":{"w":598,"h":44}}"#,
        r#"{"op":"delete","target":"crewBar-3"}"#,
    ];
    for json in full {
        let mut e = Editor::new();
        // The outcome does not matter here: the helper panics before applying when the schema
        // refuses the command.
        let _ = apply(&mut e, json);
    }
    // The helper refuses a command the schema refuses, so no test can apply one.
    let refused = std::panic::catch_unwind(|| {
        let mut e = Editor::new();
        apply(&mut e, r#"{"op":"create","kind":"base","colour":"red"}"#)
    });
    assert!(
        refused.is_err(),
        "the helper applied a command the schema refuses"
    );
    // And the commands the core answers `invalidCommand` are refused by the schema too.
    for json in [
        r#"{"op":"explode","target":"Acme"}"#,
        r#"{"op":"move","to":{"x":0,"y":0}}"#,
        r#"{"op":"create"}"#,
        r#"{"op":"delete","target":"Acme","extra":1}"#,
        r#"{"op":"create","kind":"base","children":[{"kind":"crewBar","in":"Acme"}]}"#,
    ] {
        let o = refuse(json);
        assert_eq!(
            o.error.map(|e| e.code),
            Some(ErrorCode::InvalidCommand),
            "{json}"
        );
    }
}
