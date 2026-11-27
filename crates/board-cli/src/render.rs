//! `ttufx render` (change `agent-render`, design D1): checks its arguments, resolves its target in
//! the document, then starts the app in its render mode, which draws with the code of the Export
//! dialog.

use board_core::commands::target::label;
use board_model::{Document, Page, Shape, definition};

use std::ffi::OsStr;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use crate::app::{AppCommand, Files, app_command, beside_binary};
use crate::{APP_ERROR, Args, COMMAND_ERROR, FILE_ERROR, Io, OK, Spec, open, usage_error};

/// The target the arguments name, before it is resolved in the document.
enum Wanted<'a> {
    Page(&'a str),
    Frame(&'a str),
    Selection(&'a str),
    Presentation,
}

/// The format of the output.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Format {
    Png,
    Svg,
    Pdf,
}

/// What a run asks for, once its arguments are checked (design D1, step 1).
struct Request<'a> {
    file: &'a str,
    wanted: Wanted<'a>,
    format: Format,
    scale: Option<u8>,
    out: &'a str,
}

/// Checks the arguments of a render: exactly one target, `--out`, a known format and scale.
fn checked<'a>(args: &'a Args) -> Result<Request<'a>, String> {
    let mut targets = Vec::new();
    if let Some(page) = args.option("--page") {
        targets.push(Wanted::Page(page));
    }
    if let Some(frame) = args.option("--frame") {
        targets.push(Wanted::Frame(frame));
    }
    if let Some(ids) = args.option("--selection-of") {
        targets.push(Wanted::Selection(ids));
    }
    if args.flag("--presentation") {
        targets.push(Wanted::Presentation);
    }
    if targets.len() != 1 {
        return Err(
            "give exactly one target: --page, --frame, --selection-of or --presentation".to_owned(),
        );
    }
    let wanted = targets.remove(0);
    let format = match args.option("--format") {
        None | Some("png") => Format::Png,
        Some("svg") => Format::Svg,
        Some("pdf") => Format::Pdf,
        Some(other) => return Err(format!("unknown format `{other}`: give png, svg or pdf")),
    };
    let scale = match args.option("--scale") {
        None => None,
        Some(value @ ("1" | "2" | "3" | "4")) => value.parse().ok(),
        Some(other) => return Err(format!("unknown scale `{other}`: give 1, 2, 3 or 4")),
    };
    let Some(out) = args.option("--out") else {
        return Err("the option `--out` is missing: give the path of the output".to_owned());
    };
    Ok(Request {
        file: args.positional[0].as_str(),
        wanted,
        format,
        scale,
        out,
    })
}

/// The target once resolved in the document (design D1, step 3): ids of the document.
enum Target {
    Page(String),
    Frame(String),
    Selection(Vec<String>),
    /// The presentation, with its number of slides.
    Presentation(usize),
}

/// A target the document cannot give: its code and its message (exit 1).
struct Refusal {
    code: &'static str,
    message: String,
}

fn refusal(code: &'static str, message: String) -> Refusal {
    Refusal { code, message }
}

/// True for a shape whose definition has the `frame` part.
fn is_frame(shape: &Shape) -> bool {
    definition(&shape.kind).is_some_and(|d| d.frame.is_some())
}

/// The name of a frame, as `describe` gives it.
fn frame_name(shape: &Shape) -> String {
    label(shape).unwrap_or_default()
}

/// The pages of the document, quoted with their positions, for a message.
fn page_list(pages: &[Page]) -> String {
    pages
        .iter()
        .enumerate()
        .map(|(i, p)| format!("{} \"{}\"", i + 1, p.name))
        .collect::<Vec<_>>()
        .join(", ")
}

/// The frames of every page in page order, with their page.
fn frames(pages: &[Page]) -> Vec<(&Page, &Shape)> {
    pages
        .iter()
        .flat_map(|p| p.shapes.iter().filter(|s| is_frame(s)).map(move |s| (p, s)))
        .collect()
}

/// The frames of the document, quoted with their ids and pages, for a message.
fn frame_list(frames: &[(&Page, &Shape)]) -> String {
    if frames.is_empty() {
        return "the document holds no frame".to_owned();
    }
    let list = frames
        .iter()
        .map(|(p, s)| format!("\"{}\" ({}, page \"{}\")", frame_name(s), s.id.0, p.name))
        .collect::<Vec<_>>()
        .join(", ");
    format!("the frames are {list}")
}

/// True when a page holds something to draw: a shape that is not a frame.
fn drawable(page: &Page) -> bool {
    page.shapes.iter().any(|s| !is_frame(s))
}

/// Resolves the target of a run in the document (design D1, step 3).
fn resolve(doc: &Document, wanted: &Wanted) -> Result<Target, Refusal> {
    let pages = doc.pages_view();
    match wanted {
        Wanted::Page(value) => {
            let by_position = value
                .parse::<usize>()
                .ok()
                .filter(|n| {
                    (1..=pages.len()).contains(n) && value.bytes().all(|b| b.is_ascii_digit())
                })
                .and_then(|n| pages.get(n - 1));
            let page = match by_position {
                Some(page) => page,
                None => {
                    let named: Vec<&Page> = pages.iter().filter(|p| p.name == *value).collect();
                    match named.as_slice() {
                        [page] => *page,
                        [] => {
                            return Err(refusal(
                                "unknownPage",
                                format!("no page `{value}`: the pages are {}", page_list(&pages)),
                            ));
                        }
                        _ => {
                            return Err(refusal(
                                "ambiguousPage",
                                format!(
                                    "several pages are named `{value}`: give the position of one ({})",
                                    page_list(&pages)
                                ),
                            ));
                        }
                    }
                }
            };
            if !drawable(page) {
                return Err(refusal(
                    "nothingToExport",
                    format!("the page \"{}\" holds nothing to draw", page.name),
                ));
            }
            Ok(Target::Page(page.id.0.clone()))
        }
        Wanted::Frame(value) => {
            let all = frames(&pages);
            if let Some((_, s)) = all.iter().find(|(_, s)| s.id.0 == *value) {
                return Ok(Target::Frame(s.id.0.clone()));
            }
            let named: Vec<&(&Page, &Shape)> = all
                .iter()
                .filter(|(_, s)| frame_name(s) == *value)
                .collect();
            match named.as_slice() {
                [(_, s)] => Ok(Target::Frame(s.id.0.clone())),
                [] => Err(refusal(
                    "unknownFrame",
                    format!("no frame `{value}`: {}", frame_list(&all)),
                )),
                several => Err(refusal(
                    "ambiguousFrame",
                    format!(
                        "several frames are named `{value}`: give the id of one ({})",
                        several
                            .iter()
                            .map(|(p, s)| format!("{} on page \"{}\"", s.id.0, p.name))
                            .collect::<Vec<_>>()
                            .join(", ")
                    ),
                )),
            }
        }
        Wanted::Selection(value) => {
            let ids: Vec<String> = value
                .split(',')
                .map(str::trim)
                .filter(|id| !id.is_empty())
                .map(str::to_owned)
                .collect();
            if ids.is_empty() {
                return Err(refusal(
                    "unknownElement",
                    "--selection-of names no element: give ids separated by commas".to_owned(),
                ));
            }
            let mut holder: Option<&Page> = None;
            for id in &ids {
                let Some(page) = pages
                    .iter()
                    .find(|p| p.shapes.iter().any(|s| s.id.0 == *id))
                else {
                    return Err(refusal(
                        "unknownElement",
                        format!("no element has the id `{id}` (ttufx describe lists the ids)"),
                    ));
                };
                match holder {
                    Some(first) if first.id != page.id => {
                        return Err(refusal(
                            "elementsOnSeveralPages",
                            format!(
                                "the elements are on several pages (\"{}\" and \"{}\"): give ids of one page",
                                first.name, page.name
                            ),
                        ));
                    }
                    _ => holder = Some(page),
                }
            }
            let page = holder.expect("a page holds the ids");
            let all_frames = ids
                .iter()
                .all(|id| page.shapes.iter().any(|s| s.id.0 == *id && is_frame(s)));
            if all_frames {
                return Err(refusal(
                    "nothingToExport",
                    "the elements are frames, which a selection does not draw".to_owned(),
                ));
            }
            Ok(Target::Selection(ids))
        }
        Wanted::Presentation => {
            let count = frames(&pages).len();
            if count == 0 {
                return Err(refusal(
                    "noSlide",
                    "the presentation has no slide: the document holds no frame".to_owned(),
                ));
            }
            Ok(Target::Presentation(count))
        }
    }
}

/// Checks the output (design D1, step 4): its parent folder exists, and the folder of the slides
/// of a presentation in PNG or SVG is a folder or does not exist yet. Answers the absolute path.
fn output(out: &str, slides: bool) -> Result<PathBuf, String> {
    let path = std::path::absolute(out).map_err(|e| format!("cannot use the output {out}: {e}"))?;
    let parent = path.parent().unwrap_or(Path::new("/"));
    if !parent.is_dir() {
        return Err(format!(
            "cannot write {out}: the folder {} does not exist",
            parent.display()
        ));
    }
    if slides && path.exists() && !path.is_dir() {
        return Err(format!(
            "cannot write the slides into {out}: it is a file, not a folder"
        ));
    }
    Ok(path)
}

/// `ttufx render` (design D1).
pub(crate) fn render(spec: &Spec, args: &Args, io: &mut Io) -> i32 {
    let request = match checked(args) {
        Ok(request) => request,
        Err(message) => {
            return usage_error(args.json, &message, spec.usage, io.stdout, io.stderr);
        }
    };
    let editor = match open(request.file, args, io) {
        Ok(editor) => editor,
        Err(code) => return code,
    };
    let target = match resolve(editor.document(), &request.wanted) {
        Ok(target) => target,
        Err(Refusal { code, message }) => return io.fail(args, COMMAND_ERROR, code, &message),
    };
    let slides = matches!(target, Target::Presentation(_)) && request.format != Format::Pdf;
    let out = match output(request.out, slides) {
        Ok(out) => out,
        Err(message) => return io.fail(args, FILE_ERROR, "unwritableOutput", &message),
    };
    // Design D1, step 5: the app is looked for only once the target is known.
    let env = std::env::var_os("TTUFX_APP").filter(|v| !v.is_empty());
    let flag = args.option("--app");
    // The app this binary ships in, when it ships in one (design D3, point 1).
    let beside = std::env::current_exe()
        .ok()
        .and_then(|exe| beside_binary(&exe, cfg!(windows)));
    let Some(app) = app_command(
        flag.map(Path::new),
        env.as_deref().map(Path::new),
        beside.as_deref(),
        &Disk,
    ) else {
        let named = flag
            .map(str::to_owned)
            .or_else(|| env.map(|v| v.to_string_lossy().into_owned()));
        let start = match named {
            Some(value) => format!("cannot find the app {value}"),
            None => "cannot find the app that renders".to_owned(),
        };
        return io.fail(
            args,
            APP_ERROR,
            "appNotFound",
            &format!(
                "{start}: pass --app <path to the TimeToUnfix executable or to a checkout>, or set TTUFX_APP"
            ),
        );
    };
    let file = std::path::absolute(request.file).unwrap_or_else(|_| PathBuf::from(request.file));
    let job = job(&file, &out, &target, request.format, request.scale, args);
    // Design D1, step 6, and D7: the app draws and writes, its status says how it went.
    let (status, errors) = match start(&app, &job) {
        Ok(ended) => ended,
        Err(message) => return io.fail(args, APP_ERROR, "appFailed", &message),
    };
    match map_status(status) {
        (OK, _) => {}
        (exit, code) => {
            let code = code.unwrap_or("appFailed");
            let mut message = match code {
                "invalidFile" => format!("the app cannot open {}", request.file),
                "unknownTarget" => "the target is no longer in the document".to_owned(),
                "tooLarge" => {
                    "the PNG would be too large: render at a smaller --scale, or as SVG or PDF"
                        .to_owned()
                }
                "nothingToExport" => "the target holds nothing to draw".to_owned(),
                "unwritableOutput" => format!("cannot write {}", out.display()),
                _ => match status {
                    Some(status) => format!("the app failed to render (status {status})"),
                    None => "the app ended without a status".to_owned(),
                },
            };
            if code == "appFailed" && !errors.trim().is_empty() {
                message.push_str(": ");
                message.push_str(errors.trim());
            }
            return io.fail(args, exit, code, &message);
        }
    }
    report(&out, &target, request.format, args, io)
}

/// The extension of a format.
fn extension(format: Format) -> &'static str {
    match format {
        Format::Png => "png",
        Format::Svg => "svg",
        Format::Pdf => "pdf",
    }
}

/// The request of the render mode (design D2): base64 of a JSON object with the resolved ids and
/// the absolute paths; the scale and the Background only when the run sets them.
fn job(
    file: &Path,
    out: &Path,
    target: &Target,
    format: Format,
    scale: Option<u8>,
    args: &Args,
) -> String {
    let target = match target {
        Target::Page(id) => serde_json::json!({ "page": id }),
        Target::Frame(id) => serde_json::json!({ "frame": id }),
        Target::Selection(ids) => serde_json::json!({ "selection": ids }),
        Target::Presentation(_) => serde_json::json!({ "presentation": true }),
    };
    let mut request = serde_json::json!({
        "version": 1,
        "file": file.to_string_lossy(),
        "out": out.to_string_lossy(),
        "target": target,
        "format": extension(format),
    });
    if let Some(scale) = scale {
        request["scale"] = scale.into();
    }
    if args.flag("--no-background") {
        request["background"] = false.into();
    }
    board_io::encode_base64(request.to_string().as_bytes())
}

/// The switches `ttufx` adds before the app's own arguments for the display (design D10): on
/// Linux with neither `DISPLAY` nor `WAYLAND_DISPLAY`, Chromium's headless Ozone platform, which
/// draws the same files as a display does; nothing elsewhere.
pub(crate) fn display_switches(
    os: &str,
    display: Option<&OsStr>,
    wayland: Option<&OsStr>,
) -> Vec<&'static str> {
    let missing = |value: Option<&OsStr>| value.is_none_or(OsStr::is_empty);
    if os == "linux" && missing(display) && missing(wayland) {
        vec!["--ozone-platform=headless"]
    } else {
        Vec::new()
    }
}

/// How long `ttufx` waits for the app before it stops it (design D7).
const APP_TIME_LIMIT: Duration = Duration::from_secs(180);
/// The lines of the standard error of a failed app that go into the message.
const ERROR_LINES: usize = 8;

/// Starts the app with the request in a temporary folder of its own, and removes that folder
/// once the app has ended: the app takes its temporary profile there, and Chromium still writes
/// into a profile while it shuts down, after the last code of the shell has run (design D4).
fn start(app: &AppCommand, job: &str) -> Result<(Option<i32>, String), String> {
    let temp = temporary_folder()
        .map_err(|e| format!("cannot make a temporary folder for the app: {e}"))?;
    let ended = run_app(app, job, &temp);
    remove_folder(&temp);
    ended
}

/// A new folder in the temporary folder of the system, `ttufx-render-<pid>-<n>`.
fn temporary_folder() -> std::io::Result<PathBuf> {
    let base = std::env::temp_dir();
    let mut n = 0u32;
    loop {
        let path = base.join(format!("ttufx-render-{}-{n}", std::process::id()));
        match std::fs::create_dir(&path) {
            Ok(()) => return Ok(path),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists && n < 1000 => n += 1,
            Err(e) => return Err(e),
        }
    }
}

/// Removes a folder, trying again for a moment while a process that just ended still holds a
/// file of it (Windows).
fn remove_folder(path: &Path) {
    for _ in 0..20 {
        if std::fs::remove_dir_all(path).is_ok() || !path.exists() {
            return;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
}

/// Starts the app with the request, with no shell and `temp` as its temporary folder, and waits
/// for it: its status (none on a signal) and the last lines of its standard error. Its standard
/// output is discarded.
fn run_app(app: &AppCommand, job: &str, temp: &Path) -> Result<(Option<i32>, String), String> {
    let display = std::env::var_os("DISPLAY");
    let wayland = std::env::var_os("WAYLAND_DISPLAY");
    let mut child = Command::new(&app.program)
        .args(display_switches(
            std::env::consts::OS,
            display.as_deref(),
            wayland.as_deref(),
        ))
        .args(&app.args)
        .arg(format!("--render={job}"))
        .env("TMPDIR", temp)
        .env("TEMP", temp)
        .env("TMP", temp)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("cannot start the app {}: {e}", app.program.display()))?;
    let mut stderr = child.stderr.take().expect("a piped standard error");
    let reader = std::thread::spawn(move || {
        let mut text = Vec::new();
        let _ = stderr.read_to_end(&mut text);
        String::from_utf8_lossy(&text).into_owned()
    });
    let deadline = Instant::now() + APP_TIME_LIMIT;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if Instant::now() < deadline => std::thread::sleep(Duration::from_millis(50)),
            Ok(None) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!(
                    "the app did not finish within {} seconds",
                    APP_TIME_LIMIT.as_secs()
                ));
            }
            Err(e) => return Err(format!("cannot wait for the app: {e}")),
        }
    };
    let errors = reader.join().unwrap_or_default();
    let lines: Vec<&str> = errors.lines().filter(|l| !l.trim().is_empty()).collect();
    let last = lines[lines.len().saturating_sub(ERROR_LINES)..].join("\n");
    Ok((status.code(), last))
}

/// The width and the height of a PNG, read from its header.
fn png_size(path: &Path) -> Option<(u32, u32)> {
    let mut header = [0u8; 24];
    std::fs::File::open(path)
        .ok()?
        .read_exact(&mut header)
        .ok()?;
    if header[..8] != [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a] || &header[12..16] != b"IHDR"
    {
        return None;
    }
    let w = u32::from_be_bytes(header[16..20].try_into().ok()?);
    let h = u32::from_be_bytes(header[20..24].try_into().ok()?);
    Some((w, h))
}

/// Reports the files written (design D1, step 7): one line each, or one JSON value.
fn report(out: &Path, target: &Target, format: Format, args: &Args, io: &mut Io) -> i32 {
    let paths: Vec<PathBuf> = match (target, format) {
        (Target::Presentation(count), Format::Png | Format::Svg) => {
            slide_names(*count, extension(format))
                .into_iter()
                .map(|name| out.join(name))
                .collect()
        }
        _ => vec![out.to_path_buf()],
    };
    let pages = match (target, format) {
        (Target::Presentation(count), Format::Pdf) => Some(*count),
        (_, Format::Pdf) => Some(1),
        _ => None,
    };
    let mut files = Vec::new();
    let mut lines = Vec::new();
    for path in &paths {
        let mut file = serde_json::json!({ "path": path.to_string_lossy() });
        let mut line = format!("Wrote {}", path.display());
        if format == Format::Png
            && let Some((w, h)) = png_size(path)
        {
            file["width"] = w.into();
            file["height"] = h.into();
            line.push_str(&format!(" ({w} x {h} pixels)"));
        }
        files.push(file);
        lines.push(line);
    }
    if args.json {
        let mut value = serde_json::json!({
            "ok": true,
            "format": extension(format),
            "files": files,
        });
        if let Some(pages) = pages {
            value["pages"] = pages.into();
        }
        io.json(&value);
    } else {
        for line in lines {
            io.out(&line);
        }
        if let Some(pages) = pages {
            io.out(&format!("{pages} page(s)"));
        }
    }
    OK
}

/// The file system as it is.
struct Disk;

impl Files for Disk {
    fn is_file(&self, path: &Path) -> bool {
        path.is_file()
    }
    fn is_dir(&self, path: &Path) -> bool {
        path.is_dir()
    }
    fn read(&self, path: &Path) -> Option<String> {
        std::fs::read_to_string(path).ok()
    }
}

/// The exit code and the error code of `ttufx` for a status of the render mode (design D7), the
/// status absent when the app ended on a signal.
pub(crate) fn map_status(status: Option<i32>) -> (i32, Option<&'static str>) {
    match status {
        Some(0) => (OK, None),
        Some(65) => (FILE_ERROR, Some("invalidFile")),
        Some(66) => (COMMAND_ERROR, Some("unknownTarget")),
        Some(67) => (COMMAND_ERROR, Some("tooLarge")),
        Some(68) => (COMMAND_ERROR, Some("nothingToExport")),
        Some(69) => (FILE_ERROR, Some("unwritableOutput")),
        _ => (APP_ERROR, Some("appFailed")),
    }
}

/// The names of the files of `count` slides (design D8): `slide-01.<ext>`, ..., the number
/// zero-padded to two digits or to the width of the count.
pub(crate) fn slide_names(count: usize, ext: &str) -> Vec<String> {
    let width = count.to_string().len().max(2);
    (1..=count)
        .map(|n| format!("slide-{n:0width$}.{ext}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The render mode ends with a documented status › Each cause has its status (the `ttufx`
    /// half).
    #[test]
    fn each_cause_has_its_status() {
        let mapped: Vec<(i32, Option<&str>)> = [0, 64, 65, 66, 67, 68, 69, 70, 1]
            .into_iter()
            .map(|s| map_status(Some(s)))
            .collect();
        assert_eq!(
            mapped,
            vec![
                (0, None),
                (4, Some("appFailed")),
                (3, Some("invalidFile")),
                (1, Some("unknownTarget")),
                (1, Some("tooLarge")),
                (1, Some("nothingToExport")),
                (3, Some("unwritableOutput")),
                (4, Some("appFailed")),
                (4, Some("appFailed")),
            ]
        );
        assert_eq!(map_status(None), (4, Some("appFailed")));
    }

    /// Design D10, as tried during apply: on Linux with no display the app renders with the
    /// headless Ozone platform; with a display, and on the other systems, nothing is added.
    #[test]
    fn linux_with_no_display_renders_headless() {
        let some = Some(OsStr::new(":0"));
        assert_eq!(
            display_switches("linux", None, None),
            vec!["--ozone-platform=headless"]
        );
        assert!(display_switches("linux", some, None).is_empty());
        assert!(display_switches("linux", None, Some(OsStr::new("wayland-0"))).is_empty());
        // An empty variable is no display.
        assert_eq!(
            display_switches("linux", Some(OsStr::new("")), None),
            vec!["--ozone-platform=headless"]
        );
        assert!(display_switches("macos", None, None).is_empty());
        assert!(display_switches("windows", None, None).is_empty());
    }

    /// The names of the slide files agree with the shell's `slideNames` (design D8).
    #[test]
    fn the_slide_files_are_numbered_in_order() {
        assert_eq!(
            slide_names(3, "png"),
            vec!["slide-01.png", "slide-02.png", "slide-03.png"]
        );
        let many = slide_names(120, "svg");
        assert_eq!(many.len(), 120);
        assert_eq!(many[0], "slide-001.svg");
        assert_eq!(many[9], "slide-010.svg");
        assert_eq!(many[119], "slide-120.svg");
    }
}
