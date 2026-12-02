//! The command line `ttufx` (change `agent-cli`): its subcommands, so that `main` only maps the
//! result to an exit code. Arguments are parsed by hand (design D1): nine subcommands, their
//! options and flags, and `--help`.

mod app;
pub mod clock;
mod live;
mod mcp;
mod render;

use std::io::{Read, Write};
use std::path::Path;

use board_core::Editor;
use board_core::commands::{Command, CommandError, CommandOutcome, ErrorCode};
use board_file::OpenError;
use serde_json::Value;

/// The run succeeded.
pub const OK: i32 = 0;
/// A command, or the commands, could not be applied.
pub const COMMAND_ERROR: i32 = 1;
/// The arguments are not a valid use of `ttufx`.
pub const USAGE: i32 = 2;
/// A file could not be read, decoded or written.
pub const FILE_ERROR: i32 = 3;
/// The app that renders could not be found, could not be started or failed to render (change
/// `agent-render`).
pub const APP_ERROR: i32 = 4;

/// The help of `ttufx` (`ttufx help`, `ttufx --help`).
pub const HELP: &str = "\
ttufx: create, read and change TimeToUnfix documents (.ttufx) with the command language of the
app, without opening the app.

Usage: ttufx <subcommand> [arguments] [options]

Subcommands:
  new <file> [--lang fr|en] [--title <t>]   Write a new document of one empty page.
  apply <file> [<commands.json> | -]        Apply commands, a JSON array or JSON Lines, in order;
        [--seed <seed>]                     all or nothing: a failing command writes nothing.
                                            New ids carry the seed, given or drawn per run.
  describe <file>                           Print the document as a tree, with its warnings.
  kinds                                     Print the kinds of elements of the language.
  schema                                    Print the JSON Schema of the commands.
  validate <file>                           Report why a file cannot be opened, or its warnings.
  render <file> <target> --out <path>       Draw a page, a frame, elements or the presentation
                                            to PNG, SVG or PDF with the app, as Export does.
  version                                   Print the version of the app.
  mcp                                       Serve MCP on the standard streams: the file tools,
                                            and the live tools that drive the open app.
  help                                      Print this help; `ttufx <subcommand> --help` prints
                                            the help of a subcommand.

Options:
  --json   Print exactly one JSON value on the standard output, errors included.

Exit codes:
  0  success
  1  a command could not be applied (nothing was written), or the target of a render cannot
     be drawn
  2  usage error: an unknown subcommand or option, a missing argument
  3  a file could not be read, decoded or written
  4  the app that renders could not be found, could not be started or failed to render

A file open in the app may be written: the app reads a file only when it opens it, so the
window does not see the change until the file is opened again, and saving from that window
replaces what ttufx wrote. ttufx mcp, by contrast, drives the open app live (ttufx mcp --help).
";

const NEW: &str = "\
Usage: ttufx new <file> [--lang fr|en] [--title <t>] [--json]

Writes a new document of one empty page, \"Page 1\", with the default settings of a new document
of the app. --lang records the language of the document (fr or en), --title its title. An
existing file is never overwritten (exit 3).
";

const APPLY: &str = "\
Usage: ttufx apply <file> [<commands.json> | -] [--seed <seed>] [--json]

Applies the commands of <commands.json>, or of the standard input for - or when it is absent, to
the document <file>, in order. The commands are a JSON array or JSON Lines (one command per
non-blank line); `ttufx schema` gives their JSON Schema, and an image may be given by its path
(`image: {\"path\": \"logo.png\"}`, relative to the commands file). The file is written once,
when every command succeeded; at the first failing command nothing is written and the file is
unchanged (exit 1). Each result has the index of its command, from 0, and the ids it created.

The ids a run creates carry an author seed, `<kind>-<seed>-<n>`, so that two runs or a run and
the app never issue the same id: --seed gives it (1 to 16 lowercase letters or digits, starting
with a letter; any other is refused with exit 2), and without it each run draws its own. The seed
is not written in the file.

A file open in the app may be written: the app does not see the change until the file is opened
again, and saving from its window replaces what ttufx wrote.
";

const DESCRIBE: &str = "\
Usage: ttufx describe <file> [--json]

Prints the document as a tree, page by page, with the warnings on the unFIX norm. Reads only.
";

const KINDS: &str = "\
Usage: ttufx kinds [--json]

Prints the kinds of elements of the command language, one line per kind.
";

const SCHEMA: &str = "\
Usage: ttufx schema [--json]

Prints the JSON Schema of the commands that `ttufx apply` reads (always JSON).
";

const VALIDATE: &str = "\
Usage: ttufx validate <file> [--json]

Reads the file as the app opens it: reports why it cannot be opened (exit 3), or its warnings
(exit 0, a warning never blocks). Reads only.
";

const RENDER: &str = "\
Usage: ttufx render <file> (--page <number|name> | --frame <name|id> | --selection-of <ids>
                            | --presentation)
                    [--format png|svg|pdf] [--scale 1|2|3|4] [--no-background]
                    [--app <path>] --out <path> [--json]

Draws one target of the document with the app, as the Export dialog does, and writes it at
--out. Exactly one target:
  --page <number|name>     a page, by its position from 1 or by its name (the whole drawing)
  --frame <name|id>        a frame, by its id or by its name on any page
  --selection-of <ids>     elements of one page, by their ids separated by commas
  --presentation           the slides of the presentation, in order

The format is PNG unless --format says otherwise. A page, a frame or elements give one file at
--out; a PDF holds one page, or one per slide for the presentation; the presentation in PNG or
SVG gives one file per slide in the folder --out (slide-01.png, slide-02.png, ...). The scale
and the Background start from the choices the document records, else x2 and on; --scale (PNG
only) and --no-background replace them. An existing output is replaced; the document is never
written.

The app is --app (the TimeToUnfix executable, or a checkout of the project after npm run build
and npm run build:electron), else the environment variable TTUFX_APP, else the app this ttufx
ships in.
";

const MCP: &str = "\
Usage: ttufx mcp

Serves the MCP protocol (JSON-RPC, one message per line) on the standard input and output until
the input ends, for an agent that launches it as a local MCP server. Takes no argument.

File tools, which need no app: new, apply, describe, render, kinds and schema, on a .ttufx path,
as the subcommands of the same name.

Live tools, which drive the open app live: list_windows, apply_commands, describe_window and
render_window. They need the live mode: in TimeToUnfix, open the Agent skill dialog and turn on
\"Allow agents to control TimeToUnfix\", then copy the configuration it shows, which runs
ttufx mcp with the environment variables TTUFX_TOKEN (the token of the app) and TTUFX_SOCKET
(the address of the app). Each command of an agent is one undo step in its window.
";

const VERSION_HELP: &str = "\
Usage: ttufx version [--json]

Prints the version of the app.
";

/// A subcommand: its name, its positional arguments (required, at most), the options that take a
/// value, the flags that take none, and its usage.
struct Spec {
    name: &'static str,
    required: usize,
    max: usize,
    valued: &'static [&'static str],
    flags: &'static [&'static str],
    usage: &'static str,
}

const SPECS: &[Spec] = &[
    Spec {
        name: "new",
        required: 1,
        max: 1,
        valued: &["--lang", "--title"],
        flags: &[],
        usage: NEW,
    },
    Spec {
        name: "apply",
        required: 1,
        max: 2,
        valued: &["--seed"],
        flags: &[],
        usage: APPLY,
    },
    Spec {
        name: "describe",
        required: 1,
        max: 1,
        valued: &[],
        flags: &[],
        usage: DESCRIBE,
    },
    Spec {
        name: "kinds",
        required: 0,
        max: 0,
        valued: &[],
        flags: &[],
        usage: KINDS,
    },
    Spec {
        name: "schema",
        required: 0,
        max: 0,
        valued: &[],
        flags: &[],
        usage: SCHEMA,
    },
    Spec {
        name: "validate",
        required: 1,
        max: 1,
        valued: &[],
        flags: &[],
        usage: VALIDATE,
    },
    Spec {
        name: "render",
        required: 1,
        max: 1,
        valued: &[
            "--page",
            "--frame",
            "--selection-of",
            "--format",
            "--scale",
            "--out",
            "--app",
        ],
        flags: &["--presentation", "--no-background"],
        usage: RENDER,
    },
    Spec {
        name: "version",
        required: 0,
        max: 0,
        valued: &[],
        flags: &[],
        usage: VERSION_HELP,
    },
    Spec {
        name: "mcp",
        required: 0,
        max: 0,
        valued: &[],
        flags: &[],
        usage: MCP,
    },
];

/// The arguments of a subcommand, once parsed.
struct Args {
    positional: Vec<String>,
    options: Vec<(&'static str, String)>,
    flags: Vec<&'static str>,
    json: bool,
}

impl Args {
    fn flag(&self, name: &str) -> bool {
        self.flags.contains(&name)
    }

    fn option(&self, name: &str) -> Option<&str> {
        self.options
            .iter()
            .find(|(n, _)| *n == name)
            .map(|(_, v)| v.as_str())
    }
}

/// What the parser found: the help to print, or a subcommand to run.
enum Parsed {
    Help(&'static str),
    Run(&'static Spec, Args),
}

/// A usage error: its message and the usage to print after it.
struct Usage {
    message: String,
    usage: &'static str,
}

fn parse(args: &[String]) -> Result<Parsed, Usage> {
    let Some(first) = args.first() else {
        return Err(Usage {
            message: "a subcommand is missing".to_owned(),
            usage: HELP,
        });
    };
    if matches!(first.as_str(), "help" | "--help" | "-h") {
        return Ok(Parsed::Help(HELP));
    }
    let Some(spec) = SPECS.iter().find(|s| s.name == first) else {
        return Err(Usage {
            message: format!("unknown subcommand `{first}`"),
            usage: HELP,
        });
    };
    let usage = |message: String| Usage {
        message,
        usage: spec.usage,
    };
    let mut parsed = Args {
        positional: Vec::new(),
        options: Vec::new(),
        flags: Vec::new(),
        json: false,
    };
    let mut rest = args[1..].iter();
    while let Some(arg) = rest.next() {
        match arg.as_str() {
            "--help" | "-h" => return Ok(Parsed::Help(spec.usage)),
            "--json" => parsed.json = true,
            "-" => parsed.positional.push(arg.clone()),
            option if option.starts_with('-') => {
                if let Some(flag) = spec.flags.iter().find(|n| **n == option) {
                    parsed.flags.push(flag);
                    continue;
                }
                let Some(name) = spec.valued.iter().find(|n| **n == option) else {
                    return Err(usage(format!("unknown option `{option}`")));
                };
                let Some(value) = rest.next() else {
                    return Err(usage(format!("the option `{name}` needs a value")));
                };
                parsed.options.push((name, value.clone()));
            }
            _ => parsed.positional.push(arg.clone()),
        }
    }
    if parsed.positional.len() < spec.required {
        return Err(usage("the file argument is missing".to_owned()));
    }
    if parsed.positional.len() > spec.max {
        return Err(usage(format!(
            "unexpected argument `{}`",
            parsed.positional[spec.max]
        )));
    }
    Ok(Parsed::Run(spec, parsed))
}

/// Runs `ttufx` with `args` (without the program name) and returns the exit code.
pub fn run(
    args: &[String],
    stdin: &mut dyn Read,
    stdout: &mut dyn Write,
    stderr: &mut dyn Write,
) -> i32 {
    match parse(args) {
        Ok(Parsed::Help(text)) => {
            let _ = stdout.write_all(text.as_bytes());
            OK
        }
        Err(Usage { message, usage }) => {
            let json = args.iter().any(|a| a == "--json");
            usage_error(json, &message, usage, stdout, stderr)
        }
        Ok(Parsed::Run(spec, args)) => {
            let mut io = Io {
                stdin,
                stdout,
                stderr,
            };
            match spec.name {
                "version" => version(&args, &mut io),
                "new" => new(spec, &args, &mut io),
                "describe" => describe(&args, &mut io),
                "apply" => apply(&args, &mut io),
                "kinds" => kinds(&args, &mut io),
                "schema" => schema(&mut io),
                "validate" => validate(&args, &mut io),
                "render" => render::render(spec, &args, &mut io),
                "mcp" => mcp::serve(&mut std::io::BufReader::new(io.stdin), io.stdout, io.stderr),
                name => todo!("{name}"),
            }
        }
    }
}

/// A usage error: the message and the usage on the standard error, and with `--json` one JSON
/// value on the standard output too. Exit 2.
fn usage_error(
    json: bool,
    message: &str,
    usage: &str,
    stdout: &mut dyn Write,
    stderr: &mut dyn Write,
) -> i32 {
    let _ = writeln!(stderr, "ttufx: {message}\n\n{usage}");
    if json {
        let error = serde_json::json!({
            "ok": false,
            "error": { "code": "usage", "message": message }
        });
        let _ = writeln!(stdout, "{error}");
    }
    USAGE
}

/// The version of the app, the `version` of `package.json` (design D4).
pub const VERSION: &str = env!("TTUFX_VERSION");

/// The streams of a run.
struct Io<'a> {
    stdin: &'a mut dyn Read,
    stdout: &'a mut dyn Write,
    stderr: &'a mut dyn Write,
}

impl Io<'_> {
    /// Prints one JSON value on the standard output.
    fn json(&mut self, value: &serde_json::Value) {
        let _ = writeln!(self.stdout, "{value}");
    }

    /// Prints a text on the standard output.
    fn out(&mut self, text: &str) {
        let _ = writeln!(self.stdout, "{text}");
    }

    /// Reports an error with its code and returns `exit`: one JSON value on the standard output
    /// with `--json`, a line on the standard error otherwise.
    fn fail(&mut self, args: &Args, exit: i32, code: &str, message: &str) -> i32 {
        if args.json {
            self.json(&serde_json::json!({
                "ok": false,
                "error": { "code": code, "message": message }
            }));
        } else {
            let _ = writeln!(self.stderr, "ttufx: {message} ({code})");
        }
        exit
    }
}

/// The code of a refused file, as the binding names it (`OpenCode`).
fn open_code(error: &OpenError) -> &'static str {
    match error {
        OpenError::FileFormatTooNew => "fileFormatTooNew",
        OpenError::InvalidFile => "invalidFile",
    }
}

/// Reads and opens a document file, or reports why it cannot (exit 3).
fn open(path: &str, args: &Args, io: &mut Io) -> Result<Editor, i32> {
    let bytes = match std::fs::read(path) {
        Ok(bytes) => bytes,
        Err(e) => {
            return Err(io.fail(
                args,
                FILE_ERROR,
                "unreadableFile",
                &format!("cannot read {path}: {e}"),
            ));
        }
    };
    let mut editor = Editor::new();
    match board_io::open_bytes(&mut editor, &bytes) {
        Ok(_) => Ok(editor),
        Err(error) => {
            let message = match error {
                OpenError::FileFormatTooNew => format!(
                    "{path} was written by a newer version of the app: update TimeToUnfix to open it"
                ),
                OpenError::InvalidFile => format!("{path} is not a valid TimeToUnfix document"),
            };
            Err(io.fail(args, FILE_ERROR, open_code(&error), &message))
        }
    }
}

/// The bytes of the document of a session, saved now with the version of the app.
fn saved(editor: &mut Editor, path: &str, args: &Args, io: &mut Io) -> Result<Vec<u8>, i32> {
    board_io::save_bytes(editor, &clock::now(), VERSION).map_err(|e| {
        io.fail(
            args,
            FILE_ERROR,
            "unwritableFile",
            &format!("cannot write {path}: {e:?}"),
        )
    })
}

/// Writes the bytes of a document file safely, or reports why it cannot (exit 3).
fn write(path: &str, bytes: &[u8], args: &Args, io: &mut Io) -> Result<(), i32> {
    write_safely(Path::new(path), bytes).map_err(|e| {
        io.fail(
            args,
            FILE_ERROR,
            "unwritableFile",
            &format!("cannot write {path}: {e}"),
        )
    })
}

/// Safe writes (design D9): the bytes go to a temporary file in the folder of the target, synced,
/// then renamed over the target, so that the target is either the old file or the new one. On an
/// error the temporary file is removed.
fn write_safely(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let folder = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    let name = path
        .file_name()
        .ok_or_else(|| std::io::Error::other("the path names no file"))?;
    let temp = folder.join(format!(
        ".{}.{}.tmp",
        name.to_string_lossy(),
        std::process::id()
    ));
    let result = (|| {
        let mut file = std::fs::File::create_new(&temp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        if let Ok(metadata) = std::fs::metadata(path) {
            std::fs::set_permissions(&temp, metadata.permissions())?;
        }
        std::fs::rename(&temp, path)
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(&temp);
    }
    result
}

/// `ttufx new` (design D5): an empty document of one page, the properties of the options.
fn new(spec: &Spec, args: &Args, io: &mut Io) -> i32 {
    let path = args.positional[0].as_str();
    let language = args.option("--lang");
    if let Some(language) = language
        && !matches!(language, "fr" | "en")
    {
        return usage_error(
            args.json,
            &format!("unknown language `{language}`: give fr or en"),
            spec.usage,
            io.stdout,
            io.stderr,
        );
    }
    if Path::new(path).exists() {
        return io.fail(
            args,
            FILE_ERROR,
            "fileExists",
            &format!("{path} already exists: ttufx new never overwrites a file"),
        );
    }
    let mut editor = Editor::new();
    let title = args.option("--title");
    if title.is_some() || language.is_some() {
        let mut command = serde_json::json!({ "op": "setDocument" });
        if let Some(title) = title {
            command["title"] = title.into();
        }
        if let Some(language) = language {
            command["language"] = language.into();
        }
        let command: Command = serde_json::from_value(command).expect("a setDocument command");
        let outcome = editor.apply_command(command);
        if let Some(error) = outcome.error {
            let code = serde_json::to_value(error.code).expect("a code is JSON");
            return io.fail(
                args,
                COMMAND_ERROR,
                code.as_str().unwrap_or_default(),
                &error.message,
            );
        }
    }
    let bytes = match saved(&mut editor, path, args, io) {
        Ok(bytes) => bytes,
        Err(code) => return code,
    };
    if let Err(code) = write(path, &bytes, args, io) {
        return code;
    }
    if args.json {
        io.json(&serde_json::json!({ "ok": true, "file": path }));
    } else {
        io.out(&format!("Wrote {path}."));
    }
    OK
}

/// `ttufx describe` (design D10): the description of `agent-commands`. Reads only.
fn describe(args: &Args, io: &mut Io) -> i32 {
    let path = args.positional[0].as_str();
    let editor = match open(path, args, io) {
        Ok(editor) => editor,
        Err(code) => return code,
    };
    if args.json {
        let value = serde_json::to_value(editor.describe()).expect("a description is JSON");
        io.json(&value);
        OK
    } else {
        let _ = io.stdout.write_all(editor.describe_text().as_bytes());
        OK
    }
}

fn version(args: &Args, io: &mut Io) -> i32 {
    if args.json {
        io.json(&serde_json::json!({ "version": VERSION }));
    } else {
        io.out(VERSION);
    }
    OK
}

/// Reads the commands of a run (design D6, step 2): a JSON array when the first non-blank
/// character is `[`, JSON Lines otherwise. A text that is not JSON gives the index of the faulty
/// element (the array) or of the faulty non-blank line (JSON Lines), and the message of the parser.
fn parse_commands(text: &str) -> Result<Vec<Value>, (usize, String)> {
    if text.trim_start().starts_with('[') {
        return parse_array(text);
    }
    text.lines()
        .filter(|l| !l.trim().is_empty())
        .enumerate()
        .map(|(i, l)| serde_json::from_str(l).map_err(|e| (i, e.to_string())))
        .collect()
}

/// Reads a JSON array element by element, so that an error names the element it is in.
fn parse_array(text: &str) -> Result<Vec<Value>, (usize, String)> {
    use serde::Deserializer as _;
    use serde::de::{SeqAccess, Visitor};
    use std::cell::Cell;

    struct Elements<'a>(&'a Cell<usize>);

    impl<'de> Visitor<'de> for Elements<'_> {
        type Value = Vec<Value>;

        fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
            f.write_str("an array of commands")
        }

        fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Vec<Value>, A::Error> {
            let mut out = Vec::new();
            while let Some(value) = seq.next_element()? {
                out.push(value);
                self.0.set(out.len());
            }
            Ok(out)
        }
    }

    let read = Cell::new(0);
    let mut parser = serde_json::Deserializer::from_str(text);
    parser
        .deserialize_seq(Elements(&read))
        .and_then(|values| parser.end().map(|()| values))
        .map_err(|e| (read.get(), e.to_string()))
}

/// The text of a result: `[i] ok created: …; changed: …; deleted: …`, or the error.
fn result_line(index: usize, outcome: &CommandOutcome) -> String {
    let ids = |ids: &[board_model::ShapeId]| {
        ids.iter()
            .map(|id| id.0.as_str())
            .collect::<Vec<_>>()
            .join(", ")
    };
    if let Some(error) = &outcome.error {
        let code = serde_json::to_value(error.code).expect("a code is JSON");
        return format!(
            "[{index}] error {} at {}: {}",
            code.as_str().unwrap_or_default(),
            if error.pointer.is_empty() {
                "/"
            } else {
                error.pointer.as_str()
            },
            error.message
        );
    }
    let mut parts = Vec::new();
    for (name, list) in [
        ("created", &outcome.created),
        ("changed", &outcome.changed),
        ("deleted", &outcome.deleted),
    ] {
        if !list.is_empty() {
            parts.push(format!("{name}: {}", ids(list)));
        }
    }
    if let Some(page) = &outcome.page {
        parts.push(format!("page: {page}"));
    }
    if let Some(group) = &outcome.group {
        parts.push(format!("group: {group}"));
    }
    if parts.is_empty() {
        format!("[{index}] ok")
    } else {
        format!("[{index}] ok {}", parts.join("; "))
    }
}

/// The JSON of a result: its index, then the outcome of `agent-commands`.
fn result_json(index: usize, outcome: &CommandOutcome) -> Value {
    let mut value = serde_json::json!({ "index": index });
    if let (Some(object), Value::Object(fields)) = (
        value.as_object_mut(),
        serde_json::to_value(outcome).expect("an outcome is JSON"),
    ) {
        object.extend(fields);
    }
    value
}

/// `ttufx apply` (design D6): reads the file and the commands, applies them in order, writes the
/// file once.
fn apply(args: &Args, io: &mut Io) -> i32 {
    let path = args.positional[0].as_str();
    // The author seed of the run (change `author-scoped-ids`, design D3), checked before the file
    // is read.
    let seed = match args.option("--seed") {
        Some(seed) if !board_core::ids::valid_seed(seed) => {
            return usage_error(
                args.json,
                &format!(
                    "the seed `{seed}` must be 1 to 16 lowercase letters or digits, starting with a letter"
                ),
                APPLY,
                io.stdout,
                io.stderr,
            );
        }
        Some(seed) => seed.to_owned(),
        None => drawn_seed(),
    };
    let mut editor = match open(path, args, io) {
        Ok(editor) => editor,
        Err(code) => return code,
    };
    editor.handle(board_core::Input::SetAuthorSeed {
        seed: Some(seed),
        t: 0.0,
    });
    let source = args.positional.get(1).map_or("-", String::as_str);
    let text = if source == "-" {
        let mut text = String::new();
        if let Err(e) = io.stdin.read_to_string(&mut text) {
            return io.fail(
                args,
                FILE_ERROR,
                "unreadableFile",
                &format!("cannot read the standard input: {e}"),
            );
        }
        text
    } else {
        match std::fs::read_to_string(source) {
            Ok(text) => text,
            Err(e) => {
                return io.fail(
                    args,
                    FILE_ERROR,
                    "unreadableFile",
                    &format!("cannot read {source}: {e}"),
                );
            }
        }
    };
    // Steps 2 and 3: every command is read and prepared before any is applied.
    let folder = if source == "-" {
        Path::new(".")
    } else {
        Path::new(source)
            .parent()
            .filter(|p| !p.as_os_str().is_empty())
            .unwrap_or(Path::new("."))
    };
    let mut failed = None;
    let mut commands = Vec::new();
    match parse_commands(&text) {
        Err((i, message)) => failed = Some((i, CommandOutcome::invalid(&message))),
        Ok(values) => {
            for (i, mut value) in values.into_iter().enumerate() {
                if let Err(error) = prepare_elements(&mut value, folder) {
                    failed = Some((i, CommandOutcome::failed(error)));
                    break;
                }
                match serde_json::from_value::<Command>(value) {
                    Ok(command) => commands.push(command),
                    Err(e) => {
                        failed = Some((i, CommandOutcome::invalid(&e.to_string())));
                        break;
                    }
                }
            }
        }
    }
    // Step 4: in order, stopping at the first failure.
    let mut results = Vec::new();
    if failed.is_none() {
        for (i, mut command) in commands.into_iter().enumerate() {
            let outcome = match board_io::prepare_command_images(&mut editor, &mut command) {
                Ok(_) => editor.apply_command(command),
                Err(outcome) => outcome,
            };
            if !outcome.ok {
                failed = Some((i, outcome));
                break;
            }
            results.push(outcome);
        }
    }
    if let Some((index, outcome)) = failed {
        return report_failure(path, &results, index, &outcome, args, io);
    }
    // Step 5: one write, when there was at least one command.
    let written = !results.is_empty();
    if written {
        let bytes = match saved(&mut editor, path, args, io) {
            Ok(bytes) => bytes,
            Err(code) => return code,
        };
        if let Err(code) = write(path, &bytes, args, io) {
            return code;
        }
    }
    if args.json {
        io.json(&serde_json::json!({
            "ok": true,
            "file": path,
            "written": written,
            "results": results_json(&results),
        }));
    } else {
        for (i, outcome) in results.iter().enumerate() {
            io.out(&result_line(i, outcome));
        }
        if written {
            io.out(&format!("Wrote {path}."));
        }
    }
    OK
}

/// A seed drawn for a run: 4 characters, a lowercase letter then lowercase letters or digits,
/// from the random keys of `std::hash::RandomState` (no new crate).
fn drawn_seed() -> String {
    use std::hash::{BuildHasher, RandomState};
    const LETTERS: &[u8] = b"abcdefghijklmnopqrstuvwxyz";
    const ALPHANUMERIC: &[u8] = b"abcdefghijklmnopqrstuvwxyz0123456789";
    let mut n = RandomState::new().hash_one(std::process::id());
    let mut seed = String::with_capacity(4);
    seed.push(char::from(LETTERS[(n % 26) as usize]));
    n /= 26;
    for _ in 0..3 {
        seed.push(char::from(ALPHANUMERIC[(n % 36) as usize]));
        n /= 36;
    }
    seed
}

fn results_json(results: &[CommandOutcome]) -> Vec<Value> {
    results
        .iter()
        .enumerate()
        .map(|(i, o)| result_json(i, o))
        .collect()
}

/// A run that failed at `index` (design D6): the results before it, then the error, and nothing
/// written. Exit 1.
fn report_failure(
    path: &str,
    results: &[CommandOutcome],
    index: usize,
    outcome: &CommandOutcome,
    args: &Args,
    io: &mut Io,
) -> i32 {
    if args.json {
        io.json(&serde_json::json!({
            "ok": false,
            "file": path,
            "written": false,
            "results": results_json(results),
            "failed": { "index": index, "error": outcome.error },
        }));
        return COMMAND_ERROR;
    }
    for (i, outcome) in results.iter().enumerate() {
        io.out(&result_line(i, outcome));
    }
    let mut text = result_line(index, outcome);
    if let Some(error) = &outcome.error {
        for candidate in &error.candidates {
            text.push_str(&format!(
                "\n    candidate: {} ({})",
                candidate.id, candidate.path
            ));
        }
        if let Some(min) = error.min {
            text.push_str(&format!("\n    min: {min}"));
        }
        if let Some(max) = error.max {
            text.push_str(&format!("\n    max: {max}"));
        }
    }
    let _ = writeln!(
        io.stderr,
        "{text}\nNothing was written; {path} is unchanged."
    );
    COMMAND_ERROR
}

/// Why `ttufx` refuses a command that names an official card (design D8).
const CARD_REFUSED: &str = "ttufx cannot place an official card in this version: place it in the app (Cards), or create an image from a picture file with image.path.";

/// Prepares the elements of a command before any command is applied: an element, child or item
/// that names an official card is refused (design D8), and images by path are read (design D7):
/// in a `create` and its `children`, or in the `items` of a
/// `createMany` and their `children`, an `image` that gives a `path` is read from `folder` (an
/// absolute path as given) and rewritten as the `{name, data}` of the language, so that its bytes
/// go through the shared step of the page. The name is the file name by default.
fn prepare_elements(command: &mut Value, folder: &Path) -> Result<(), CommandError> {
    prepare_command(command, folder, true)
}

/// Prepares the elements of a command of the live mode (change `agent-mcp`, design D8): images by
/// path are read as for `ttufx apply`, and official cards are left to the page, which resolves
/// them.
pub(crate) fn prepare_live_command(command: &mut Value, folder: &Path) -> Result<(), CommandError> {
    prepare_command(command, folder, false)
}

fn prepare_command(
    command: &mut Value,
    folder: &Path,
    refuse_cards: bool,
) -> Result<(), CommandError> {
    match command.get("op").and_then(Value::as_str) {
        Some("create") => prepare_element(command, "", folder, refuse_cards),
        Some("createMany") => match command.get_mut("items").and_then(Value::as_array_mut) {
            Some(items) => items.iter_mut().enumerate().try_for_each(|(k, item)| {
                prepare_element(item, &format!("/items/{k}"), folder, refuse_cards)
            }),
            None => Ok(()),
        },
        _ => Ok(()),
    }
}

fn prepare_element(
    element: &mut Value,
    pointer: &str,
    folder: &Path,
    refuse_cards: bool,
) -> Result<(), CommandError> {
    // Official cards are refused in this version (design D8).
    if refuse_cards && element.get("card").is_some() {
        return Err(CommandError::new(
            ErrorCode::UnsupportedKind,
            CARD_REFUSED,
            &format!("{pointer}/card"),
        ));
    }
    if let Some(image) = element.get_mut("image").and_then(Value::as_object_mut)
        && let Some(path) = image.get("path").and_then(Value::as_str).map(str::to_owned)
    {
        let file = folder.join(&path);
        let bytes = std::fs::read(&file).map_err(|e| {
            CommandError::new(
                ErrorCode::InvalidValue,
                &format!("Cannot read the image {path} ({}): {e}.", file.display()),
                &format!("{pointer}/image/path"),
            )
        })?;
        let name = match image.get("name").and_then(Value::as_str) {
            Some(name) => name.to_owned(),
            None => Path::new(&path)
                .file_name()
                .map_or_else(|| path.clone(), |n| n.to_string_lossy().into_owned()),
        };
        image.remove("path");
        image.insert("name".to_owned(), Value::String(name));
        image.insert(
            "data".to_owned(),
            Value::String(board_io::encode_base64(&bytes)),
        );
    }
    if let Some(children) = element.get_mut("children").and_then(Value::as_array_mut) {
        for (i, child) in children.iter_mut().enumerate() {
            prepare_element(
                child,
                &format!("{pointer}/children/{i}"),
                folder,
                refuse_cards,
            )?;
        }
    }
    Ok(())
}

/// `ttufx kinds` (design D10): one line per kind, or the list of the binding's `kinds()` in JSON.
fn kinds(args: &Args, io: &mut Io) -> i32 {
    let kinds = board_core::commands::kinds::kinds();
    if args.json {
        io.json(&serde_json::json!({ "kinds": kinds }));
    } else {
        for k in &kinds {
            io.out(&format!(
                "{}  {}  {}  {}x{}  create: {}",
                k.kind,
                k.family,
                k.names.en,
                k.default_size.w,
                k.default_size.h,
                if k.creatable { "yes" } else { "no" }
            ));
        }
    }
    OK
}

/// The pointer of the image bytes in the schema of the language (design D7).
const IMAGE_BYTES: &str = "/$defs/imageBytes";

/// The JSON Schema of the commands `ttufx apply` reads (design D7): the schema of the language,
/// with the image by path of the command line.
pub fn command_schema() -> Value {
    let mut schema: Value =
        serde_json::from_str(board_core::commands::COMMAND_SCHEMA).expect("the schema is JSON");
    let bytes = schema
        .pointer_mut(IMAGE_BYTES)
        .unwrap_or_else(|| panic!("the schema of the language has no {IMAGE_BYTES}"));
    let original = bytes.take();
    *bytes = serde_json::json!({
        "oneOf": [
            original,
            {
                "description": "An image file read by the command line only (ttufx apply): its path, relative to the commands file (the working directory for the standard input), and its name, the file name by default.",
                "type": "object",
                "required": ["path"],
                "additionalProperties": false,
                "properties": {
                    "path": { "type": "string", "description": "The path of a PNG, a JPEG or an SVG." },
                    "name": { "type": "string", "description": "The name of the image, for the messages." }
                }
            }
        ]
    });
    schema
}

/// `ttufx schema`: always JSON.
fn schema(io: &mut Io) -> i32 {
    let text = serde_json::to_string_pretty(&command_schema()).expect("the schema is JSON");
    io.out(&text);
    OK
}

/// `ttufx validate` (design D10): the answer of the app's check, then the warnings. Reads only.
fn validate(args: &Args, io: &mut Io) -> i32 {
    let path = args.positional[0].as_str();
    let editor = match open(path, args, io) {
        Ok(editor) => editor,
        Err(code) => return code,
    };
    let warnings = editor.describe().warnings;
    if args.json {
        io.json(&serde_json::json!({ "ok": true, "file": path, "warnings": warnings }));
    } else {
        io.out(&format!("ok: {path} opens in the app"));
        for w in &warnings {
            io.out(&format!("  {} {}: {}", w.code, w.ids.join(" "), w.message));
        }
    }
    OK
}
