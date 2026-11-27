//! `ttufx render` (change `agent-render`, design D1): checks its arguments, resolves its target in
//! the document, then starts the app in its render mode, which draws with the code of the Export
//! dialog.

use board_core::commands::target::label;
use board_model::{Document, Page, Shape, definition};

use std::path::{Path, PathBuf};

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
    let target = match target {
        Target::Page(id) | Target::Frame(id) => id,
        Target::Selection(ids) => ids.join(","),
        Target::Presentation(count) => format!("{count} slides"),
    };
    let format = match request.format {
        Format::Png => "png",
        Format::Svg => "svg",
        Format::Pdf => "pdf",
    };
    todo!(
        "the render of {target} as {format} at x{:?} to {}",
        request.scale,
        out.display()
    )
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
