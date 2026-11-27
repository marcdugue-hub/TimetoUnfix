//! The command line has documented exit codes and a JSON output (spec `agent-cli`).

mod common;

use common::{TempDir, run_in, valid_lines};

/// The command line has documented exit codes and a JSON output › Every JSON output parses
#[test]
fn every_json_output_parses() {
    let dir = TempDir::new("json");
    let base = valid_lines(r#"{"op":"create","kind":"base","label":"Acme"}"#);
    let runs: [(&[&str], Option<&str>); 7] = [
        (&["new", "plan.ttufx", "--json"], None),
        (&["apply", "plan.ttufx", "-", "--json"], Some(base)),
        (&["describe", "plan.ttufx", "--json"], None),
        (&["kinds", "--json"], None),
        (&["schema", "--json"], None),
        (&["validate", "plan.ttufx", "--json"], None),
        (&["version", "--json"], None),
    ];
    for (args, stdin) in runs {
        let out = run_in(dir.path(), args, stdin);
        assert_eq!(out.code, 0, "{args:?}: {out:?}");
        let _ = out.json();
    }
}

/// The command line has documented exit codes and a JSON output: with `--json`, an error is one
/// JSON value on the standard output too (the requirement), a usage error included.
#[test]
fn a_usage_error_with_json_is_one_json_value() {
    let dir = TempDir::new("json-usage");
    for args in [
        &["describe", "--json"][..],
        &["new", "plan.ttufx", "--lang", "de", "--json"][..],
        &["kinds", "--nope", "--json"][..],
    ] {
        let out = run_in(dir.path(), args, None);
        assert_eq!(out.code, 2, "{args:?}: {out:?}");
        let value = out.json();
        assert_eq!(value["ok"], false, "{args:?}: {value}");
        assert_eq!(value["error"]["code"], "usage", "{args:?}: {value}");
        assert!(
            !out.stderr.is_empty(),
            "the usage goes to the standard error"
        );
    }
    assert!(dir.names().is_empty(), "files created: {:?}", dir.names());
}
