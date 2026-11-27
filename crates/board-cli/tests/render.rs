//! `ttufx render` (spec `agent-cli`, change `agent-render`): its usage, the resolution of its
//! target before the app starts, its output checks, and how it finds and starts the app.

mod common;

use common::{TempDir, run_in};

/// A folder holding a document written by `ttufx new`, `plan.ttufx`.
fn planned(name: &str) -> TempDir {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    dir
}

/// Render takes one target, a format and an output › A render needs one target
#[test]
fn a_render_needs_one_target() {
    let dir = planned("one-target");
    for args in [
        &["render", "plan.ttufx", "--out", "plan.png"][..],
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--presentation",
            "--out",
            "plan.png",
        ][..],
    ] {
        let out = run_in(dir.path(), args, None);
        assert_eq!(out.code, 2, "{args:?}: {out:?}");
        assert!(
            out.stderr.contains("Usage: ttufx render"),
            "{args:?}: the usage of render is not shown: {out:?}"
        );
        assert!(!dir.join("plan.png").exists(), "{args:?}: plan.png written");
    }
}

/// Render takes one target, a format and an output › A render needs an output
#[test]
fn a_render_needs_an_output() {
    let dir = planned("an-output");
    let out = run_in(dir.path(), &["render", "plan.ttufx", "--page", "1"], None);
    assert_eq!(out.code, 2, "{out:?}");
    assert!(out.stderr.contains("--out"), "{out:?}");
    assert!(
        out.stderr.contains("Usage: ttufx render"),
        "the usage of render is not shown: {out:?}"
    );
}

/// Render takes one target, a format and an output › An unknown format or scale is a usage error
#[test]
fn an_unknown_format_or_scale_is_a_usage_error() {
    let dir = planned("format-scale");
    for (args, output) in [
        (
            &[
                "render",
                "plan.ttufx",
                "--page",
                "1",
                "--format",
                "jpg",
                "--out",
                "plan.jpg",
            ][..],
            "plan.jpg",
        ),
        (
            &[
                "render",
                "plan.ttufx",
                "--page",
                "1",
                "--format",
                "png",
                "--scale",
                "5",
                "--out",
                "plan.png",
            ][..],
            "plan.png",
        ),
    ] {
        let out = run_in(dir.path(), args, None);
        assert_eq!(out.code, 2, "{args:?}: {out:?}");
        assert!(
            out.stderr.contains("Usage: ttufx render"),
            "{args:?}: the usage of render is not shown: {out:?}"
        );
        assert!(!dir.join(output).exists(), "{args:?}: {output} written");
    }
}
