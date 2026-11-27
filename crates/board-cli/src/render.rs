//! `ttufx render` (change `agent-render`, design D1): checks its arguments, resolves its target in
//! the document, then starts the app in its render mode, which draws with the code of the Export
//! dialog.

use crate::{Args, Io, Spec, usage_error};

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

/// `ttufx render` (design D1).
pub(crate) fn render(spec: &Spec, args: &Args, io: &mut Io) -> i32 {
    let request = match checked(args) {
        Ok(request) => request,
        Err(message) => {
            return usage_error(args.json, &message, spec.usage, io.stdout, io.stderr);
        }
    };
    let target = match request.wanted {
        Wanted::Page(name) | Wanted::Frame(name) | Wanted::Selection(name) => name,
        Wanted::Presentation => "the presentation",
    };
    let format = match request.format {
        Format::Png => "png",
        Format::Svg => "svg",
        Format::Pdf => "pdf",
    };
    todo!(
        "the render of {target} of {} as {format} at x{:?} to {}",
        request.file,
        request.scale,
        request.out
    )
}
