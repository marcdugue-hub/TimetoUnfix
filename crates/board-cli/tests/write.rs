//! The command line writes a file safely (spec `agent-cli`, design D9).

mod common;

use common::{TempDir, bytes, run_in, valid_lines};

const VALID: &str = r#"{"op":"create","kind":"base","label":"Acme"}"#;
const FAILING: &str = r#"{"op":"create","kind":"crewPlatfrom","label":"Payments"}"#;

fn planned(name: &str) -> TempDir {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    dir
}

/// The command line writes a file safely › No temporary file is left behind
#[test]
fn no_temporary_file_is_left_behind() {
    let dir = planned("write-temp");
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "-"],
        Some(valid_lines(VALID)),
    );
    assert_eq!(out.code, 0, "{out:?}");
    assert_eq!(dir.names(), ["plan.ttufx"]);
    let out = run_in(dir.path(), &["apply", "plan.ttufx", "-"], Some(FAILING));
    assert_eq!(out.code, 1, "{out:?}");
    assert_eq!(dir.names(), ["plan.ttufx"]);
}

/// The command line writes a file safely › A write that fails leaves the file as it was
#[cfg(unix)]
#[test]
fn a_write_that_fails_leaves_the_file_as_it_was() {
    use std::os::unix::fs::PermissionsExt;

    /// Gives the folder its permissions back, even when an assertion fails.
    struct Writable<'a>(&'a std::path::Path);
    impl Drop for Writable<'_> {
        fn drop(&mut self) {
            let _ = std::fs::set_permissions(self.0, std::fs::Permissions::from_mode(0o755));
        }
    }

    let dir = planned("write-fails");
    let path = dir.join("plan.ttufx");
    let before = bytes(&path);
    std::fs::set_permissions(dir.path(), std::fs::Permissions::from_mode(0o555))
        .expect("a read-only folder");
    let _writable = Writable(dir.path());
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "-"],
        Some(valid_lines(VALID)),
    );
    assert_eq!(out.code, 3, "{out:?}");
    assert_eq!(bytes(&path), before, "the file changed");
    assert_eq!(dir.names(), ["plan.ttufx"]);
}
