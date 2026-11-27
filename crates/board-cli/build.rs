//! Sets `TTUFX_VERSION` to the `version` of the root `package.json` (change `agent-cli`, design
//! D4): the command line has the version of the app, bumped in one place.

fn main() {
    let path = "../../package.json";
    println!("cargo:rerun-if-changed={path}");
    let package = std::fs::read_to_string(path).expect("the root package.json");
    let version = version(&package).expect("a \"version\" in the root package.json");
    println!("cargo:rustc-env=TTUFX_VERSION={version}");
}

/// The value of the first `"version"` member of a JSON text, read without a JSON library.
fn version(package: &str) -> Option<&str> {
    let after = &package[package.find("\"version\"")? + "\"version\"".len()..];
    let after = after.trim_start().strip_prefix(':')?.trim_start();
    let value = after.strip_prefix('"')?;
    Some(&value[..value.find('"')?])
}
