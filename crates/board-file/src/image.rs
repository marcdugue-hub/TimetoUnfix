//! Preparing an image file (image-import, design D2 and D3): sniff the content, check the
//! structure, strip the metadata of a JPEG and of a PNG, sanitize an SVG, read the natural size.
//!
//! A pure function from bytes to bytes: no clock, no file, no random source. The pixels are never
//! decoded or re-encoded, and the original bytes are not kept by anyone. The name of the file and
//! the media type the host gives are not inputs: the content decides.

use quick_xml::Reader;
use quick_xml::XmlVersion;
use quick_xml::events::{BytesStart, Event};

/// The largest file taken in, 20 MiB (20 971 520 bytes). The page and the desktop shell hold a
/// copy of this number, and a test pins the three to the same literal.
pub const MAX_BYTES: usize = 20 * 1024 * 1024;

/// Why a file is not taken in.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ImageError {
    /// Over `MAX_BYTES`.
    TooLarge,
    /// Not a JPEG, a PNG or an SVG that can be read: another type, a truncated or damaged file,
    /// a document that is not well-formed XML.
    Unsupported,
    /// An SVG that the sanitizer cannot make safe.
    Unsafe,
}

/// An image ready to be stored as an asset: the bytes to store (stripped or sanitized), their
/// media type and the natural size of the picture, in document units.
#[derive(Debug, Clone, PartialEq)]
pub struct Prepared {
    pub mime: &'static str,
    pub bytes: Vec<u8>,
    pub width: f64,
    pub height: f64,
}

/// Prepares a file. The size is checked first, before any parsing.
pub fn prepare(bytes: &[u8]) -> Result<Prepared, ImageError> {
    if bytes.len() > MAX_BYTES {
        return Err(ImageError::TooLarge);
    }
    if bytes.starts_with(&PNG_SIGNATURE) {
        png(bytes)
    } else if bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        jpeg(bytes)
    } else {
        svg(bytes)
    }
}

// ----------------------------------------------------------------------- PNG

const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];

/// The ancillary chunks that carry text, Exif and a date.
const PNG_DROPPED: [&[u8; 4]; 5] = [b"tEXt", b"zTXt", b"iTXt", b"eXIf", b"tIME"];

fn be32(bytes: &[u8]) -> u32 {
    u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])
}

/// Walks the chunks, copies all but the five above (CRCs copied, not recomputed), and stops at
/// `IEND`: what follows it is dropped.
fn png(bytes: &[u8]) -> Result<Prepared, ImageError> {
    let mut out = Vec::with_capacity(bytes.len());
    out.extend_from_slice(&PNG_SIGNATURE);
    let mut pos = PNG_SIGNATURE.len();
    let mut size = None;
    let mut data = false;
    loop {
        if pos + 12 > bytes.len() {
            return Err(ImageError::Unsupported);
        }
        let len = be32(&bytes[pos..]) as usize;
        let kind: [u8; 4] = [
            bytes[pos + 4],
            bytes[pos + 5],
            bytes[pos + 6],
            bytes[pos + 7],
        ];
        let end = pos
            .checked_add(12)
            .and_then(|n| n.checked_add(len))
            .ok_or(ImageError::Unsupported)?;
        if end > bytes.len() || !kind.iter().all(u8::is_ascii_alphabetic) {
            return Err(ImageError::Unsupported);
        }
        if size.is_none() {
            if &kind != b"IHDR" || len != 13 {
                return Err(ImageError::Unsupported);
            }
            let (w, h) = (be32(&bytes[pos + 8..]), be32(&bytes[pos + 12..]));
            if w == 0 || h == 0 {
                return Err(ImageError::Unsupported);
            }
            size = Some((f64::from(w), f64::from(h)));
        } else if &kind == b"IHDR" {
            return Err(ImageError::Unsupported);
        }
        data |= &kind == b"IDAT";
        if !PNG_DROPPED.contains(&&kind) {
            out.extend_from_slice(&bytes[pos..end]);
        }
        pos = end;
        if &kind == b"IEND" {
            break;
        }
    }
    let (width, height) = size.ok_or(ImageError::Unsupported)?;
    if !data {
        return Err(ImageError::Unsupported);
    }
    Ok(Prepared {
        mime: "image/png",
        bytes: out,
        width,
        height,
    })
}

// ---------------------------------------------------------------------- JPEG

/// Whether a segment carries metadata. The JFIF header, the color profile and the Adobe color
/// transform are needed to show the picture with its colors and are kept; every other application
/// segment, the extension segments and the comments are dropped.
fn jpeg_dropped(marker: u8, payload: &[u8]) -> bool {
    match marker {
        0xe0 => !payload.starts_with(b"JFIF\0"),
        0xe2 => !payload.starts_with(b"ICC_PROFILE\0"),
        0xee => !payload.starts_with(b"Adobe"),
        0xe1 | 0xe3..=0xed | 0xef | 0xf0..=0xfd | 0xfe => true,
        _ => false,
    }
}

/// Walks the segments up to the end of the image, scan data included, copying all but the
/// metadata. The entropy-coded data are copied untouched. What follows the end marker is dropped.
fn jpeg(bytes: &[u8]) -> Result<Prepared, ImageError> {
    let len = bytes.len();
    let mut out = vec![0xff, 0xd8];
    let mut pos = 2;
    let mut size = None;
    let mut scanned = false;
    loop {
        // A marker: 0xff, any number of 0xff of fill, then the code.
        if pos >= len || bytes[pos] != 0xff {
            return Err(ImageError::Unsupported);
        }
        let mut at = pos + 1;
        while at < len && bytes[at] == 0xff {
            at += 1;
        }
        if at >= len {
            return Err(ImageError::Unsupported);
        }
        let marker = bytes[at];
        match marker {
            0xd9 => {
                if !scanned || size.is_none() {
                    return Err(ImageError::Unsupported);
                }
                out.extend_from_slice(&[0xff, 0xd9]);
                break;
            }
            // Standalone markers: TEM and the restarts.
            0x01 | 0xd0..=0xd7 => {
                out.extend_from_slice(&bytes[pos..=at]);
                pos = at + 1;
            }
            // Reserved codes, a second start of image, a stuffed zero.
            0x00 | 0x02..=0xbf | 0xd8 => return Err(ImageError::Unsupported),
            _ => {
                if at + 3 > len {
                    return Err(ImageError::Unsupported);
                }
                let seg = usize::from(u16::from_be_bytes([bytes[at + 1], bytes[at + 2]]));
                let end = at + 1 + seg;
                if seg < 2 || end > len {
                    return Err(ImageError::Unsupported);
                }
                let payload = &bytes[at + 3..end];
                // Frame headers: SOF0 to SOF15 but DHT, JPG and DAC.
                if matches!(marker, 0xc0..=0xc3 | 0xc5..=0xc7 | 0xc9..=0xcb | 0xcd..=0xcf) {
                    if payload.len() < 6 {
                        return Err(ImageError::Unsupported);
                    }
                    let h = u16::from_be_bytes([payload[1], payload[2]]);
                    let w = u16::from_be_bytes([payload[3], payload[4]]);
                    if w == 0 || h == 0 {
                        return Err(ImageError::Unsupported);
                    }
                    size.get_or_insert((f64::from(w), f64::from(h)));
                }
                if !jpeg_dropped(marker, payload) {
                    out.extend_from_slice(&bytes[pos..end]);
                }
                pos = end;
                if marker == 0xda {
                    scanned = true;
                    // The entropy-coded data run to the next marker that is not a stuffed zero,
                    // a restart or a fill byte.
                    let mut i = pos;
                    loop {
                        while i < len && bytes[i] != 0xff {
                            i += 1;
                        }
                        if i + 1 >= len {
                            return Err(ImageError::Unsupported);
                        }
                        match bytes[i + 1] {
                            0x00 | 0xd0..=0xd7 => i += 2,
                            0xff => i += 1,
                            _ => break,
                        }
                    }
                    out.extend_from_slice(&bytes[pos..i]);
                    pos = i;
                }
            }
        }
    }
    let (width, height) = size.ok_or(ImageError::Unsupported)?;
    Ok(Prepared {
        mime: "image/jpeg",
        bytes: out,
        width,
        height,
    })
}

// ----------------------------------------------------------------------- SVG

const SVG_NS: &str = "http://www.w3.org/2000/svg";
const XLINK_NS: &str = "http://www.w3.org/1999/xlink";
const XML_NS: &str = "http://www.w3.org/XML/1998/namespace";

/// The elements that survive: shapes, paths, text, groups, gradients, patterns, clip paths, masks,
/// filters, `defs`, `symbol`, `use`, `title`, `desc` and `style`, with the pictures a `use` or an
/// `image` may show. Everything else, `script` and `foreignObject` among them, goes with its
/// content.
const ELEMENTS: &[&str] = &[
    "svg",
    "g",
    "defs",
    "symbol",
    "use",
    "title",
    "desc",
    "style",
    "switch",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "textPath",
    "image",
    "marker",
    "linearGradient",
    "radialGradient",
    "stop",
    "pattern",
    "clipPath",
    "mask",
    "filter",
    "feBlend",
    "feColorMatrix",
    "feComponentTransfer",
    "feComposite",
    "feConvolveMatrix",
    "feDiffuseLighting",
    "feDisplacementMap",
    "feDistantLight",
    "feDropShadow",
    "feFlood",
    "feFuncA",
    "feFuncB",
    "feFuncG",
    "feFuncR",
    "feGaussianBlur",
    "feImage",
    "feMerge",
    "feMergeNode",
    "feMorphology",
    "feOffset",
    "fePointLight",
    "feSpecularLighting",
    "feSpotLight",
    "feTile",
    "feTurbulence",
];

/// The elements that show a picture or a symbol by reference: without a reference that survives,
/// they are removed.
const REFERENCING: &[&str] = &["use", "image", "feImage"];

/// What an element declares for its children: the prefixes it binds.
type Frame = Vec<(String, String)>;

/// The kept elements, innermost last, with what they declared.
struct Open {
    name: String,
    frame: Frame,
}

fn svg(bytes: &[u8]) -> Result<Prepared, ImageError> {
    let text = std::str::from_utf8(bytes).map_err(|_| ImageError::Unsupported)?;
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    sanitize(text)
}

fn escape(text: &str, quote: bool) -> String {
    let mut out = String::with_capacity(text.len());
    for c in text.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' if quote => out.push_str("&quot;"),
            c => out.push(c),
        }
    }
    out
}

/// A value with every ASCII space and control character removed and lowercased: how a browser
/// reads the scheme of an address.
fn squeezed(value: &str) -> String {
    value
        .chars()
        .filter(|c| !c.is_ascii_whitespace() && !c.is_ascii_control())
        .collect::<String>()
        .to_ascii_lowercase()
}

/// Whether every `url(` of a value points to an element of the same document.
fn urls_stay_inside(value: &str) -> bool {
    let lower = value.to_ascii_lowercase();
    let mut rest = lower.as_str();
    while let Some(i) = rest.find("url(") {
        rest = &rest[i + 4..];
        let arg = rest.trim_start();
        let arg = arg.strip_prefix(['"', '\'']).unwrap_or(arg).trim_start();
        if !arg.starts_with('#') {
            return false;
        }
    }
    true
}

/// A style (the text of a `style` element or the value of a `style` attribute) is unsafe when it
/// imports, evaluates, names `javascript:`, hides any of them behind a CSS escape, or loads
/// something that is not an element of the document.
fn style_is_unsafe(style: &str) -> bool {
    let lower = style.to_ascii_lowercase();
    lower.contains("@import")
        || lower.contains("expression(")
        || squeezed(style).contains("javascript:")
        || style.contains('\\')
        || !urls_stay_inside(style)
}

fn href_is_kept(value: &str) -> bool {
    let v = value.trim();
    if v.starts_with('#') {
        return true;
    }
    let lower = v.to_ascii_lowercase();
    [
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/gif;base64,",
        "data:image/webp;base64,",
    ]
    .iter()
    .any(|p| lower.starts_with(p))
}

fn lookup<'a>(open: &'a [Open], current: &'a [(String, String)], prefix: &str) -> Option<&'a str> {
    if prefix == "xml" {
        return Some(XML_NS);
    }
    current
        .iter()
        .rev()
        .map(|(p, u)| (p, u))
        .chain(
            open.iter()
                .rev()
                .flat_map(|o| o.frame.iter().rev().map(|(p, u)| (p, u))),
        )
        .find(|(p, _)| p.as_str() == prefix)
        .map(|(_, u)| u.as_str())
}

/// One attribute after the rules: the name it is written under and its value, or `None` when it
/// is removed. `Err` when the file is refused.
fn attribute(
    open: &[Open],
    current: &Frame,
    key: &str,
    value: &str,
) -> Result<Option<(String, String)>, ImageError> {
    let (prefix, local) = key.split_once(':').unwrap_or(("", key));
    let namespace = if prefix.is_empty() {
        None
    } else {
        Some(lookup(open, current, prefix).ok_or(ImageError::Unsupported)?)
    };
    let name = match namespace {
        None => local.to_owned(),
        Some(XLINK_NS) if local == "href" => "xlink:href".to_owned(),
        Some(XML_NS) if local == "space" || local == "lang" => format!("xml:{local}"),
        Some(_) => return Ok(None),
    };
    if local.to_ascii_lowercase().starts_with("on") {
        return Ok(None);
    }
    if local == "href" {
        if !href_is_kept(value) {
            return Ok(None);
        }
    } else if local == "style" {
        if style_is_unsafe(value) {
            return Err(ImageError::Unsafe);
        }
    } else if !urls_stay_inside(value) {
        return Ok(None);
    }
    if squeezed(value).contains("javascript:") {
        return Ok(None);
    }
    Ok(Some((name, value.to_owned())))
}

/// How an element begins: the sanitized tag and the frame it declares, or `None` when the element
/// is removed with its content.
struct Tag {
    text: String,
    local: String,
    frame: Frame,
}

fn start_tag(
    e: &BytesStart<'_>,
    open: &[Open],
    root: bool,
    empty: bool,
) -> Result<Option<Tag>, ImageError> {
    let name = e.name().as_ref().to_owned();
    let mut raw = Vec::new();
    for a in e.attributes() {
        let a = a.map_err(|_| ImageError::Unsupported)?;
        let key = a.key.as_ref().to_owned();
        let value = a
            .normalized_value(XmlVersion::Implicit1_0)
            .map_err(|_| ImageError::Unsupported)?
            .into_owned();
        raw.push((key, value));
    }
    // The namespaces this element declares come first: they apply to its own name and attributes.
    let frame: Frame = raw
        .iter()
        .filter_map(|(k, v)| {
            if k == "xmlns" {
                Some((String::new(), v.clone()))
            } else {
                k.strip_prefix("xmlns:").map(|p| (p.to_owned(), v.clone()))
            }
        })
        .collect();
    let (prefix, local) = name.split_once(':').unwrap_or(("", name.as_str()));
    let namespace = lookup(open, &frame, prefix);
    if !prefix.is_empty() && namespace.is_none() {
        return Err(ImageError::Unsupported);
    }
    // No namespace at all is read as the SVG one, as a lenient reader would.
    let in_svg = matches!(namespace, Some(SVG_NS) | None);
    if root && (!in_svg || local != "svg") {
        return Err(ImageError::Unsupported);
    }
    if !in_svg || !ELEMENTS.contains(&local) {
        return Ok(None);
    }
    let mut attributes = Vec::new();
    let mut href_kept = false;
    for (key, value) in &raw {
        if key == "xmlns" || key.starts_with("xmlns:") {
            continue;
        }
        if let Some((n, v)) = attribute(open, &frame, key, value)? {
            href_kept |= n == "href" || n == "xlink:href";
            attributes.push((n, v));
        }
    }
    if REFERENCING.contains(&local) && !href_kept {
        return Ok(None);
    }
    let mut text = format!("<{local}");
    if root {
        text.push_str(&format!(" xmlns=\"{SVG_NS}\" xmlns:xlink=\"{XLINK_NS}\""));
    }
    for (n, v) in &attributes {
        text.push_str(&format!(" {n}=\"{}\"", escape(v, true)));
    }
    text.push_str(if empty { "/>" } else { ">" });
    Ok(Some(Tag {
        text,
        local: local.to_owned(),
        frame,
    }))
}

fn predefined(name: &str) -> Option<char> {
    match name {
        "lt" => Some('<'),
        "gt" => Some('>'),
        "amp" => Some('&'),
        "quot" => Some('"'),
        "apos" => Some('\''),
        _ => None,
    }
}

/// The root attributes the size is read from, kept as written.
struct RootSize {
    width: Option<String>,
    height: Option<String>,
    view_box: Option<String>,
}

fn root_size(e: &BytesStart<'_>) -> RootSize {
    let get = |key: &str| {
        e.attributes()
            .flatten()
            .find(|a| a.key.as_ref() == key)
            .and_then(|a| a.normalized_value(XmlVersion::Implicit1_0).ok())
            .map(|v| v.into_owned())
    };
    RootSize {
        width: get("width"),
        height: get("height"),
        view_box: get("viewBox"),
    }
}

/// A length of the root element in document units: a number, `px`, or an absolute unit at 96 per
/// inch. A percentage, a relative unit, zero and a negative number give `None`.
fn length(value: &str) -> Option<f64> {
    let v = value.trim();
    let split = v
        .find(|c: char| !(c.is_ascii_digit() || matches!(c, '.' | '+' | '-' | 'e' | 'E')))
        .unwrap_or(v.len());
    // `e` may start the unit `em` or `ex`: the number is the longest prefix that parses.
    let (mut number, mut unit) = v.split_at(split);
    if unit.is_empty() || number.parse::<f64>().is_ok() {
    } else {
        while !number.is_empty() && number.parse::<f64>().is_err() {
            let cut = number.len() - 1;
            number = &number[..cut];
        }
        unit = &v[number.len()..];
    }
    let n: f64 = number.parse().ok()?;
    let factor = match unit.trim() {
        "" | "px" => 1.0,
        "pt" => 96.0 / 72.0,
        "pc" => 16.0,
        "in" => 96.0,
        "cm" => 96.0 / 2.54,
        "mm" => 96.0 / 25.4,
        _ => return None,
    };
    let px = n * factor;
    (px.is_finite() && px > 0.0).then_some(px)
}

/// The width and height of a `viewBox`, or `None`.
fn view_box(value: &str) -> Option<(f64, f64)> {
    let parts: Vec<f64> = value
        .split(|c: char| c.is_ascii_whitespace() || c == ',')
        .filter(|p| !p.is_empty())
        .map(|p| p.parse::<f64>())
        .collect::<Result<_, _>>()
        .ok()?;
    match parts[..] {
        [_, _, w, h] if w.is_finite() && h.is_finite() && w > 0.0 && h > 0.0 => Some((w, h)),
        _ => None,
    }
}

/// The natural size of an SVG: its `width` and `height`, else its `viewBox` (a side given alone
/// takes the ratio of the box), else 300 by 150, the size a browser gives a picture with none.
fn natural_size(root: &RootSize) -> (f64, f64) {
    let width = root.width.as_deref().and_then(length);
    let height = root.height.as_deref().and_then(length);
    let vb = root.view_box.as_deref().and_then(view_box);
    match (width, height, vb) {
        (Some(w), Some(h), _) => (w, h),
        (Some(w), None, Some((vw, vh))) => (w, w * vh / vw),
        (None, Some(h), Some((vw, vh))) => (h * vw / vh, h),
        (None, None, Some(vb)) => vb,
        (w, h, None) => (w.unwrap_or(300.0), h.unwrap_or(150.0)),
    }
}

/// Adds the text of an element, or refuses text outside the root.
fn put_text(
    piece: &str,
    open: &[Open],
    out: &mut String,
    style: &mut Option<String>,
) -> Result<(), ImageError> {
    if open.is_empty() {
        return if piece.trim().is_empty() {
            Ok(())
        } else {
            Err(ImageError::Unsupported)
        };
    }
    if let Some(buffer) = style {
        buffer.push_str(piece);
    }
    out.push_str(&escape(piece, false));
    Ok(())
}

fn sanitize(text: &str) -> Result<Prepared, ImageError> {
    let mut reader = Reader::from_str(text);
    let mut out = String::with_capacity(text.len());
    let mut open: Vec<Open> = Vec::new();
    // The depth inside a removed element, 0 when the content is kept.
    let mut removed = 0usize;
    let mut size = None;
    let mut closed = false;
    // The text of the `style` element being read, checked when it ends.
    let mut style: Option<String> = None;
    loop {
        let event = reader.read_event().map_err(|_| ImageError::Unsupported)?;
        if removed > 0 {
            match event {
                Event::Start(_) => removed += 1,
                Event::End(_) => removed -= 1,
                Event::Eof => return Err(ImageError::Unsupported),
                _ => {}
            }
            continue;
        }
        match event {
            Event::Start(e) | Event::Empty(e) if closed => {
                let _ = e;
                return Err(ImageError::Unsupported);
            }
            Event::Start(e) => {
                let root = open.is_empty();
                match start_tag(&e, &open, root, false)? {
                    None => removed = 1,
                    Some(tag) => {
                        if root {
                            size = Some(root_size(&e));
                        }
                        out.push_str(&tag.text);
                        if tag.local == "style" {
                            style = Some(String::new());
                        }
                        open.push(Open {
                            name: tag.local,
                            frame: tag.frame,
                        });
                    }
                }
            }
            Event::Empty(e) => {
                let root = open.is_empty();
                if let Some(tag) = start_tag(&e, &open, root, true)? {
                    if root {
                        size = Some(root_size(&e));
                    }
                    out.push_str(&tag.text);
                }
                closed |= root;
            }
            Event::End(_) => {
                let element = open.pop().ok_or(ImageError::Unsupported)?;
                if let Some(css) = style.take()
                    && style_is_unsafe(&css)
                {
                    return Err(ImageError::Unsafe);
                }
                out.push_str(&format!("</{}>", element.name));
                closed |= open.is_empty();
            }
            Event::Text(t) => put_text(
                &t.xml_content(XmlVersion::Implicit1_0),
                &open,
                &mut out,
                &mut style,
            )?,
            Event::CData(c) => put_text(
                &c.xml_content(XmlVersion::Implicit1_0),
                &open,
                &mut out,
                &mut style,
            )?,
            Event::GeneralRef(r) => {
                let c = match r.resolve_char_ref() {
                    Ok(Some(c)) => c,
                    Ok(None) => predefined(&r).ok_or(ImageError::Unsupported)?,
                    Err(_) => return Err(ImageError::Unsupported),
                };
                put_text(&c.to_string(), &open, &mut out, &mut style)?;
            }
            Event::DocType(d) => {
                // Entities are how a small file becomes a huge one or reads another file.
                if d.xml_content(XmlVersion::Implicit1_0)
                    .to_ascii_uppercase()
                    .contains("ENTITY")
                {
                    return Err(ImageError::Unsafe);
                }
            }
            Event::Comment(_) | Event::Decl(_) | Event::PI(_) => {}
            Event::Eof => break,
        }
    }
    let root = size.ok_or(ImageError::Unsupported)?;
    if !open.is_empty() || !closed {
        return Err(ImageError::Unsupported);
    }
    let (width, height) = natural_size(&root);
    Ok(Prepared {
        mime: "image/svg+xml",
        bytes: out.into_bytes(),
        width,
        height,
    })
}
