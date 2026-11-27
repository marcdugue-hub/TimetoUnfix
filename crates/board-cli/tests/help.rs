//! The command line offers its subcommands and its help (spec `agent-cli`).

mod common;

use common::{SUBCOMMANDS, TempDir, run, run_in};

/// The command line offers its subcommands and its help › The help lists the subcommands and the
/// exit codes
#[test]
fn the_help_lists_the_subcommands_and_the_exit_codes() {
    for args in [&["--help"][..], &["help"][..]] {
        let out = run(args, None);
        assert_eq!(out.code, 0, "{args:?}: {out:?}");
        for sub in SUBCOMMANDS {
            assert!(
                out.stdout.lines().any(|l| l.trim_start().starts_with(sub)),
                "{args:?}: the help does not list `{sub}`: {}",
                out.stdout
            );
        }
        for code in ["0", "1", "2", "3", "4"] {
            assert!(
                out.stdout.lines().any(|l| {
                    let l = l.trim_start();
                    l.starts_with(code) && l[1..].starts_with(char::is_whitespace) && l.len() > 4
                }),
                "{args:?}: the help does not explain the exit code {code}: {}",
                out.stdout
            );
        }
        assert!(
            out.stdout.contains("open in the app") && out.stdout.contains("opened again"),
            "{args:?}: no note on a file open in the app: {}",
            out.stdout
        );
    }
    // `--help` after a subcommand prints its usage.
    let out = run(&["apply", "--help"], None);
    assert_eq!(out.code, 0, "{out:?}");
    assert!(out.stdout.contains("ttufx apply <file>"), "{out:?}");
}

/// The command line offers its subcommands and its help › An unknown subcommand is a usage error
#[test]
fn an_unknown_subcommand_is_a_usage_error() {
    let dir = TempDir::new("unknown");
    let out = run_in(dir.path(), &["explode", "plan.ttufx"], None);
    assert_eq!(out.code, 2, "{out:?}");
    for sub in SUBCOMMANDS {
        assert!(
            out.stderr.contains(sub),
            "stderr does not name `{sub}`: {out:?}"
        );
    }
    assert!(dir.names().is_empty(), "files created: {:?}", dir.names());
}

/// The command line offers its subcommands and its help › A missing file argument is a usage error
#[test]
fn a_missing_file_argument_is_a_usage_error() {
    let out = run(&["describe"], None);
    assert_eq!(out.code, 2, "{out:?}");
    assert!(out.stderr.contains("ttufx describe <file>"), "{out:?}");
}

/// The command line offers its subcommands and its help: an unknown option is a usage error
/// (the requirement), touching no file.
#[test]
fn an_unknown_option_is_a_usage_error() {
    let dir = TempDir::new("option");
    let out = run_in(dir.path(), &["new", "plan.ttufx", "--force"], None);
    assert_eq!(out.code, 2, "{out:?}");
    assert!(out.stderr.contains("--force"), "{out:?}");
    assert!(out.stderr.contains("ttufx new <file>"), "{out:?}");
    assert!(dir.names().is_empty(), "files created: {:?}", dir.names());
}
