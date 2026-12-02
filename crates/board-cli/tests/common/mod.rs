//! Helpers of the tests of `ttufx` (change `agent-cli`, design D12): every test runs the real
//! binary in its own temporary folder.

#![allow(dead_code)]

pub mod mcp;

use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};

/// What a run of `ttufx` gave: its exit code and its two streams.
#[derive(Debug)]
pub struct Output {
    pub code: i32,
    pub stdout: String,
    pub stderr: String,
}

impl Output {
    /// The standard output as one JSON value.
    pub fn json(&self) -> serde_json::Value {
        serde_json::from_str(&self.stdout)
            .unwrap_or_else(|e| panic!("stdout is not one JSON value ({e}): {self:?}"))
    }
}

/// Runs `ttufx` with `args` in `dir`, with `stdin` on its standard input.
pub fn run_in(dir: &Path, args: &[&str], stdin: Option<&str>) -> Output {
    let mut child = Command::new(env!("CARGO_BIN_EXE_ttufx"))
        .args(args)
        .current_dir(dir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("ttufx starts");
    {
        let mut input = child.stdin.take().expect("stdin");
        if let Some(text) = stdin {
            // A run that does not read its input may close it first.
            let _ = input.write_all(text.as_bytes());
        }
    }
    let out = child.wait_with_output().expect("ttufx ends");
    Output {
        code: out.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&out.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&out.stderr).into_owned(),
    }
}

/// Runs `ttufx` with `args` in `dir`, with the environment changed by `env`: a value sets a
/// variable, `None` removes it.
pub fn run_env(dir: &Path, args: &[&str], env: &[(&str, Option<&str>)]) -> Output {
    let mut command = Command::new(env!("CARGO_BIN_EXE_ttufx"));
    command
        .args(args)
        .current_dir(dir)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    for (name, value) in env {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
    let out = command.output().expect("ttufx runs");
    Output {
        code: out.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&out.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&out.stderr).into_owned(),
    }
}

/// Decodes standard base64 with padding, written independently of the binary.
pub fn unbase64(text: &str) -> Vec<u8> {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = Vec::new();
    let mut n = 0u32;
    let mut bits = 0;
    for c in text.bytes().filter(|c| *c != b'=') {
        let v = ALPHABET
            .iter()
            .position(|a| *a == c)
            .unwrap_or_else(|| panic!("not base64: {text}"));
        n = (n << 6) | u32::try_from(v).expect("a sextet");
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(u8::try_from((n >> bits) & 0xff).expect("a byte"));
        }
    }
    out
}

/// A stand-in for the app (Unix): a shell script `app` in `folder` that writes its arguments,
/// one per line, to `calls.txt` beside it, copies the file `$STANDIN_FROM` to `$STANDIN_TO` when
/// both are set, and exits with `$STANDIN_STATUS` (0 by default).
#[cfg(unix)]
pub fn standin(folder: &Path) -> PathBuf {
    use std::os::unix::fs::PermissionsExt;
    std::fs::create_dir_all(folder).expect("the folder of the stand-in");
    let path = folder.join("app");
    std::fs::write(
        &path,
        "#!/bin/sh\n\
         printf '%s\\n' \"$@\" > \"$(dirname \"$0\")/calls.txt\"\n\
         if [ -n \"$STANDIN_FROM\" ] && [ -n \"$STANDIN_TO\" ]; then cp \"$STANDIN_FROM\" \"$STANDIN_TO\"; fi\n\
         exit \"${STANDIN_STATUS:-0}\"\n",
    )
    .expect("the stand-in");
    std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755)).expect("executable");
    path
}

/// Runs `ttufx` with `args` in a folder of its own.
pub fn run(args: &[&str], stdin: Option<&str>) -> Output {
    let dir = TempDir::new("run");
    run_in(dir.path(), args, stdin)
}

/// A temporary folder of one test, removed when it is dropped.
pub struct TempDir(PathBuf);

impl TempDir {
    pub fn new(name: &str) -> Self {
        static NEXT: AtomicUsize = AtomicUsize::new(0);
        let n = NEXT.fetch_add(1, Ordering::SeqCst);
        let path =
            std::env::temp_dir().join(format!("ttufx-test-{}-{name}-{n}", std::process::id()));
        let _ = std::fs::remove_dir_all(&path);
        std::fs::create_dir_all(&path).expect("a temporary folder");
        // The canonical path, so that a test compares paths the binary prints.
        Self(path.canonicalize().expect("a canonical path"))
    }

    pub fn path(&self) -> &Path {
        &self.0
    }

    pub fn join(&self, name: &str) -> PathBuf {
        self.0.join(name)
    }

    /// The names of the entries of the folder, sorted.
    pub fn names(&self) -> Vec<String> {
        let mut names: Vec<String> = std::fs::read_dir(&self.0)
            .expect("the folder")
            .map(|e| {
                e.expect("an entry")
                    .file_name()
                    .to_string_lossy()
                    .into_owned()
            })
            .collect();
        names.sort();
        names
    }

    /// Writes a text file in the folder and returns its path.
    pub fn write(&self, name: &str, text: &str) -> PathBuf {
        let path = self.join(name);
        std::fs::write(&path, text).expect("a written file");
        path
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// The bytes of a file.
pub fn bytes(path: &Path) -> Vec<u8> {
    std::fs::read(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

/// The nine subcommands.
pub const SUBCOMMANDS: [&str; 9] = [
    "new", "apply", "describe", "kinds", "schema", "validate", "render", "version", "mcp",
];

/// The version written in the root `package.json`.
pub fn package_version() -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../package.json");
    let package: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(path).expect("package.json"))
            .expect("package.json is JSON");
    package["version"].as_str().expect("a version").to_owned()
}

/// A PNG of `w` by `h` pixels, as the reader of `image-import` takes it (the CRCs are not read),
/// built like the one of `crates/board-wasm/tests/command_images.rs`.
pub fn png(w: u32, h: u32) -> Vec<u8> {
    fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let mut out = u32::try_from(data.len()).unwrap().to_be_bytes().to_vec();
        out.extend_from_slice(kind);
        out.extend_from_slice(data);
        out.extend_from_slice(&[1, 2, 3, 4]);
        out
    }
    let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut ihdr = w.to_be_bytes().to_vec();
    ihdr.extend_from_slice(&h.to_be_bytes());
    ihdr.extend_from_slice(&[8, 2, 0, 0, 0]);
    out.extend(chunk(b"IHDR", &ihdr));
    out.extend(chunk(b"IDAT", &[9, 8, 7, 6, 5]));
    out.extend(chunk(b"IEND", &[]));
    out
}

/// Standard base64 with padding, written independently of the binary.
pub fn base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for group in bytes.chunks(3) {
        let n = group
            .iter()
            .enumerate()
            .fold(0u32, |n, (i, b)| n | (u32::from(*b) << (16 - 8 * i)));
        for i in 0..4 {
            if i <= group.len() {
                out.push(ALPHABET[((n >> (18 - 6 * i)) & 63) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

/// The manifest of a `.ttufx` archive, read the way any other tool would.
pub fn manifest(path: &Path) -> serde_json::Value {
    let file = std::fs::File::open(path).expect("the archive");
    let mut archive = zip::ZipArchive::new(file).expect("a ZIP archive");
    let mut text = String::new();
    std::io::Read::read_to_string(
        &mut archive.by_name("manifest.json").expect("a manifest"),
        &mut text,
    )
    .expect("the manifest");
    serde_json::from_str(&text).expect("the manifest is JSON")
}

/// The names of the entries of a `.ttufx` archive.
pub fn archive_names(path: &Path) -> Vec<String> {
    let file = std::fs::File::open(path).expect("the archive");
    let mut archive = zip::ZipArchive::new(file).expect("a ZIP archive");
    (0..archive.len())
        .map(|i| {
            let entry = archive.by_index(i).expect("an entry");
            entry.name().expect("a name").into_owned()
        })
        .collect()
}

/// The schema `ttufx schema` prints, read once per test binary.
fn cli_schema() -> &'static serde_json::Value {
    static SCHEMA: std::sync::OnceLock<serde_json::Value> = std::sync::OnceLock::new();
    SCHEMA.get_or_init(|| {
        let out = run(&["schema"], None);
        assert_eq!(out.code, 0, "{out:?}");
        out.json()
    })
}

/// Checks that the schema of the command line accepts every command a test expects `ttufx apply`
/// to take (design D12), so that the schema and the command line never drift apart. Returns the
/// commands, to apply.
pub fn valid(commands: &[serde_json::Value]) -> &[serde_json::Value] {
    let validator = jsonschema::validator_for(cli_schema()).expect("a validator");
    for command in commands {
        let errors: Vec<String> = validator
            .iter_errors(command)
            .map(|e| format!("{e} at {}", e.instance_path()))
            .collect();
        assert!(
            errors.is_empty(),
            "the schema of ttufx refuses a command the test applies: {command}: {errors:?}"
        );
    }
    commands
}

/// The commands of a JSON Lines text, checked by `valid`.
pub fn valid_lines(text: &str) -> &str {
    let commands: Vec<serde_json::Value> = text
        .lines()
        .filter(|l| !l.trim().is_empty())
        .map(|l| serde_json::from_str(l).expect("a test command is JSON"))
        .collect();
    valid(&commands);
    text
}

/// Rewrites the manifest of a `.ttufx` archive with `edit`, the other entries unchanged.
pub fn rewrite_manifest(path: &Path, edit: impl FnOnce(&mut serde_json::Value)) {
    use std::io::Read;
    let file = std::fs::File::open(path).expect("the archive");
    let mut archive = zip::ZipArchive::new(file).expect("a ZIP archive");
    let mut parts = Vec::new();
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).expect("an entry");
        let mut bytes = Vec::new();
        entry.read_to_end(&mut bytes).expect("the entry");
        parts.push((entry.name().expect("a name").into_owned(), bytes));
    }
    let mut edit = Some(edit);
    let mut out = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (name, bytes) in parts {
        let bytes = match (name == "manifest.json", edit.take()) {
            (true, Some(edit)) => {
                let mut manifest: serde_json::Value =
                    serde_json::from_slice(&bytes).expect("the manifest is JSON");
                edit(&mut manifest);
                serde_json::to_vec(&manifest).expect("JSON")
            }
            (_, unused) => {
                edit = edit.or(unused);
                bytes
            }
        };
        out.start_file(name, zip::write::SimpleFileOptions::default())
            .expect("an entry");
        out.write_all(&bytes).expect("the entry");
    }
    let bytes = out.finish().expect("the archive").into_inner();
    std::fs::write(path, bytes).expect("the rewritten archive");
}
