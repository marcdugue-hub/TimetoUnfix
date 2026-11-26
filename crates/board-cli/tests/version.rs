//! The command line has the version of the app (spec `agent-cli`).

mod common;

use common::{package_version, run};

/// The command line has the version of the app › Version prints the version of package.json
#[test]
fn version_prints_the_version_of_package_json() {
    let version = package_version();
    let out = run(&["version"], None);
    assert_eq!(out.code, 0, "{out:?}");
    assert_eq!(out.stdout.trim(), version, "{out:?}");
    let out = run(&["version", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    assert_eq!(out.json(), serde_json::json!({ "version": version }));
}
