//! The text format of a shape: a dialect inspired by Markdown, owned by the core
//! (rich-post-it, design D2). The model holds the text as one string; this module gives it a
//! meaning. There is exactly one implementation of the grammar, here, and the page never parses
//! the string: it asks for the structure (`read`) and gives one back (`write`).
//!
//! | Meaning | Written |
//! |---|---|
//! | bold, italic, underline, strikethrough | `**x**`, `*x*`, `++x++`, `~~x~~` |
//! | heading 1, 2, 3 | `# `, `## `, `### ` at the start of the line |
//! | bullet item | `- ` at the start of the line (flat) |
//! | link | `[x](url)`, schemes `http`, `https`, `mailto` |
//! | alignment | `::left::`, `::center::`, `::right::` first on the line, then a space |
//! | paragraph | one line; a line feed separates paragraphs |
//!
//! Reading is **total**: a delimiter without a match is a literal character, an unknown
//! `::word::` is text, a link of another scheme keeps its text and loses the link, so a file is
//! never refused because of a text. Writing is **canonical**: marks open from the outside to the
//! inside in the order link, underline, strikethrough, bold, italic, neighbours share the marks they have in
//! common, and every literal character of the format is written after a backslash.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

/// Alignment of a paragraph. Left is the default and is never written.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Align {
    #[default]
    Left,
    Center,
    Right,
}

/// What a paragraph is: plain, a heading of level 1 to 3, or a bullet item (flat).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Block {
    #[default]
    Plain,
    H1,
    H2,
    H3,
    Bullet,
}

/// A stretch of text with one set of marks.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Run {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub strike: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub link: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Paragraph {
    pub align: Align,
    pub block: Block,
    pub runs: Vec<Run>,
}

/// The structure of a text: one paragraph per line.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct RichText {
    pub paragraphs: Vec<Paragraph>,
}

// ---------------------------------------------------------------- link addresses

const SCHEMES: [&str; 3] = ["http://", "https://", "mailto:"];

/// True for an address a link may hold: an accepted scheme and no space or control character.
pub(crate) fn valid_link(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    SCHEMES.iter().any(|s| lower.starts_with(s))
        && !url.chars().any(|c| c.is_whitespace() || c.is_control())
}

/// True when the address starts with a scheme (`word:`), as opposed to a host and a port
/// (`example.org:8080`).
fn has_scheme(address: &str) -> bool {
    let Some((head, rest)) = address.split_once(':') else {
        return false;
    };
    let mut chars = head.chars();
    chars.next().is_some_and(|c| c.is_ascii_alphabetic())
        && chars.all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '.' | '-'))
        && !rest.starts_with(|c: char| c.is_ascii_digit())
}

/// The address a link gets from what the user typed: trimmed, completed with `https://` when it
/// has no scheme, and `None` when the scheme is not accepted or the address is not usable.
pub fn link_address(input: &str) -> Option<String> {
    let address = input.trim();
    if address.is_empty() {
        return None;
    }
    let full = if has_scheme(address) {
        address.to_owned()
    } else {
        format!("https://{address}")
    };
    valid_link(&full).then_some(full)
}

// ---------------------------------------------------------------- normalization

/// The structure with its invariants: at least one paragraph, no line feed inside a run, no link
/// of an unaccepted address, no empty run, and neighbours with the same marks merged. Reading
/// gives a normalized structure and writing normalizes first.
pub fn normalize(text: RichText) -> RichText {
    let mut paragraphs: Vec<Paragraph> = text
        .paragraphs
        .into_iter()
        .map(|p| Paragraph {
            runs: normalize_runs(p.runs),
            ..p
        })
        .collect();
    if paragraphs.is_empty() {
        paragraphs.push(Paragraph::default());
    }
    RichText { paragraphs }
}

fn same_marks(a: &Run, b: &Run) -> bool {
    a.bold == b.bold
        && a.italic == b.italic
        && a.underline == b.underline
        && a.strike == b.strike
        && a.link == b.link
}

fn normalize_runs(runs: Vec<Run>) -> Vec<Run> {
    let mut out: Vec<Run> = Vec::new();
    for mut run in runs {
        if run.text.contains(['\n', '\r']) {
            run.text = run.text.replace(['\n', '\r'], " ");
        }
        if run.link.as_deref().is_some_and(|u| !valid_link(u)) {
            run.link = None;
        }
        if run.text.is_empty() {
            continue;
        }
        match out.last_mut() {
            Some(last) if same_marks(last, &run) => last.text.push_str(&run.text),
            _ => out.push(run),
        }
    }
    out
}

// ---------------------------------------------------------------- the reader

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Kind {
    Bold,
    Italic,
    Underline,
    Strike,
    Link,
}

#[derive(Debug)]
enum Node {
    Text(String),
    Span {
        kind: Kind,
        url: Option<String>,
        children: Vec<Node>,
    },
}

/// A delimiter opened and not yet closed. Until it closes it is only a hope: if the line ends
/// first, the delimiter is given back as the characters it was.
#[derive(Debug)]
struct Frame {
    kind: Kind,
    literal: &'static str,
    children: Vec<Node>,
}

#[derive(Default)]
struct Parser {
    root: Vec<Node>,
    stack: Vec<Frame>,
}

impl Parser {
    fn children(&mut self) -> &mut Vec<Node> {
        match self.stack.last_mut() {
            Some(frame) => &mut frame.children,
            None => &mut self.root,
        }
    }

    fn text(&mut self, s: &str) {
        let children = self.children();
        if let Some(Node::Text(last)) = children.last_mut() {
            last.push_str(s);
        } else {
            children.push(Node::Text(s.to_owned()));
        }
    }

    fn node(&mut self, node: Node) {
        match node {
            Node::Text(t) => self.text(&t),
            span @ Node::Span { .. } => self.children().push(span),
        }
    }

    fn top(&self) -> Option<Kind> {
        self.stack.last().map(|f| f.kind)
    }

    fn open(&mut self, kind: Kind, literal: &'static str) {
        self.stack.push(Frame {
            kind,
            literal,
            children: Vec::new(),
        });
    }

    /// Closes the top frame. A pair around nothing is not a mark: it stays as its characters.
    fn close(&mut self, closer: &str, url: Option<String>) {
        let Some(frame) = self.stack.pop() else {
            return;
        };
        if frame.children.is_empty() {
            self.text(&format!("{}{closer}", frame.literal));
        } else {
            self.children().push(Node::Span {
                kind: frame.kind,
                url,
                children: frame.children,
            });
        }
    }

    /// Gives the top frame back as the characters of its delimiter, its content staying where it is.
    fn dissolve(&mut self) {
        let Some(frame) = self.stack.pop() else {
            return;
        };
        self.text(frame.literal);
        for child in frame.children {
            self.node(child);
        }
    }

    /// A run of `n` stars resolved against the stack, from the left: a star closes an italic that
    /// is on top, two close a bold that is on top, and otherwise they open (`***` opens a bold
    /// then an italic). The canonical writer relies on this to place delimiters side by side.
    fn stars(&mut self, mut n: usize) {
        while n > 0 {
            match self.top() {
                Some(Kind::Italic) => {
                    self.close("*", None);
                    n -= 1;
                }
                Some(Kind::Bold) if n >= 2 => {
                    self.close("**", None);
                    n -= 2;
                }
                _ if n >= 3 => {
                    self.open(Kind::Bold, "**");
                    self.open(Kind::Italic, "*");
                    n -= 3;
                }
                _ if n == 2 => {
                    self.open(Kind::Bold, "**");
                    n = 0;
                }
                _ => {
                    self.open(Kind::Italic, "*");
                    n = 0;
                }
            }
        }
    }

    /// A run of `n` plus signs: pairs toggle the underline, a single one is a character.
    fn pluses(&mut self, n: usize) {
        self.pairs(n, Kind::Underline, "++", "+");
    }

    /// A run of `n` tildes: pairs toggle the strikethrough, a single one is a character.
    fn tildes(&mut self, n: usize) {
        self.pairs(n, Kind::Strike, "~~", "~");
    }

    /// A run of `n` identical characters where each pair closes `kind` on top of the stack or
    /// opens it, and a single one left is the character it is.
    fn pairs(&mut self, mut n: usize, kind: Kind, pair: &'static str, single: &str) {
        while n >= 2 {
            if self.top() == Some(kind) {
                self.close(pair, None);
            } else {
                self.open(kind, pair);
            }
            n -= 2;
        }
        if n == 1 {
            self.text(single);
        }
    }

    /// A `]` at `at`, followed by `(address)`: closes the nearest open `[`. Returns the index after
    /// the closing parenthesis, or `None` when this `]` is only a character.
    fn bracket(&mut self, chars: &[char], at: usize) -> Option<usize> {
        let link = self.stack.iter().rposition(|f| f.kind == Kind::Link)?;
        let (url, next) = address(chars, at + 1)?;
        // Marks left open inside the link text never closed: they were only characters.
        while self.stack.len() > link + 1 {
            self.dissolve();
        }
        let raw: String = chars[at..next].iter().collect();
        if valid_link(&url) {
            self.close(&raw, Some(url));
        } else if let Some(frame) = self.stack.pop() {
            // Another scheme: the text stays, the link goes.
            if frame.children.is_empty() {
                self.text(&format!("{}{raw}", frame.literal));
            }
            for child in frame.children {
                self.node(child);
            }
        }
        Some(next)
    }

    fn finish(mut self) -> Vec<Node> {
        while !self.stack.is_empty() {
            self.dissolve();
        }
        self.root
    }
}

/// The characters a backslash may precede: those the writer escapes, and the marks of a line start.
fn escapable(c: char) -> bool {
    matches!(
        c,
        '\\' | '*' | '+' | '~' | '[' | ']' | '(' | ')' | '#' | '-' | ':' | '!'
    )
}

/// The address of a link starting at the `(` at `start`: up to the matching `)`, with balanced
/// parentheses allowed. Returns it with the index after the closing parenthesis.
fn address(chars: &[char], start: usize) -> Option<(String, usize)> {
    if chars.get(start) != Some(&'(') {
        return None;
    }
    let mut url = String::new();
    let mut depth = 1usize;
    let mut i = start + 1;
    while i < chars.len() {
        match chars[i] {
            '\\' if chars
                .get(i + 1)
                .is_some_and(|c| matches!(c, '\\' | '(' | ')')) =>
            {
                url.push(chars[i + 1]);
                i += 2;
                continue;
            }
            '(' => depth += 1,
            ')' => {
                depth -= 1;
                if depth == 0 {
                    return Some((url, i + 1));
                }
            }
            _ => {}
        }
        url.push(chars[i]);
        i += 1;
    }
    None
}

#[derive(Clone, Default)]
struct Marks {
    bold: bool,
    italic: bool,
    underline: bool,
    strike: bool,
    link: Option<String>,
}

fn flatten(nodes: &[Node], marks: &Marks, out: &mut Vec<Run>) {
    for node in nodes {
        match node {
            Node::Text(text) => out.push(Run {
                text: text.clone(),
                bold: marks.bold,
                italic: marks.italic,
                underline: marks.underline,
                strike: marks.strike,
                link: marks.link.clone(),
            }),
            Node::Span {
                kind,
                url,
                children,
            } => {
                let mut inner = marks.clone();
                match kind {
                    Kind::Bold => inner.bold = true,
                    Kind::Italic => inner.italic = true,
                    Kind::Underline => inner.underline = true,
                    Kind::Strike => inner.strike = true,
                    Kind::Link => inner.link.clone_from(url),
                }
                flatten(children, &inner, out);
            }
        }
    }
}

fn read_inline(line: &str) -> Vec<Run> {
    let chars: Vec<char> = line.chars().collect();
    let mut parser = Parser::default();
    // The previous character was a bare `!`: a `[` right after it is an image marker, not a link.
    let mut bang = false;
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        let was_bang = std::mem::replace(&mut bang, false);
        match c {
            '\\' => match chars.get(i + 1) {
                Some(&next) if escapable(next) => {
                    parser.text(&next.to_string());
                    i += 2;
                }
                _ => {
                    parser.text("\\");
                    i += 1;
                }
            },
            '*' | '+' | '~' => {
                let n = chars[i..].iter().take_while(|&&x| x == c).count();
                match c {
                    '*' => parser.stars(n),
                    '+' => parser.pluses(n),
                    _ => parser.tildes(n),
                }
                i += n;
            }
            '[' if !was_bang => {
                parser.open(Kind::Link, "[");
                i += 1;
            }
            ']' => {
                if let Some(next) = parser.bracket(&chars, i) {
                    i = next;
                } else {
                    parser.text("]");
                    i += 1;
                }
            }
            '!' => {
                parser.text("!");
                bang = true;
                i += 1;
            }
            _ => {
                parser.text(&c.to_string());
                i += 1;
            }
        }
    }
    let mut runs = Vec::new();
    flatten(&parser.finish(), &Marks::default(), &mut runs);
    normalize_runs(runs)
}

/// Takes `marker` off the start of the line when it is followed by a space or by the end of the line.
fn marker<'a>(line: &'a str, marker: &str) -> Option<&'a str> {
    let after = line.strip_prefix(marker)?;
    if after.is_empty() {
        Some(after)
    } else {
        after.strip_prefix(' ')
    }
}

fn read_line(line: &str) -> Paragraph {
    let mut rest = line;
    let mut align = Align::Left;
    for (name, value) in [
        ("::left::", Align::Left),
        ("::center::", Align::Center),
        ("::right::", Align::Right),
    ] {
        if let Some(after) = marker(rest, name) {
            rest = after;
            align = value;
            break;
        }
    }
    let mut block = Block::Plain;
    for (name, value) in [
        ("###", Block::H3),
        ("##", Block::H2),
        ("#", Block::H1),
        ("-", Block::Bullet),
    ] {
        if let Some(after) = marker(rest, name) {
            rest = after;
            block = value;
            break;
        }
    }
    Paragraph {
        align,
        block,
        runs: read_inline(rest),
    }
}

/// The structure of a text. It never fails: every string is a text.
pub fn read(text: &str) -> RichText {
    RichText {
        paragraphs: text.split('\n').map(read_line).collect(),
    }
}

// ---------------------------------------------------------------- the writer

#[derive(Debug, Clone, PartialEq, Eq)]
enum Mark {
    Link(String),
    Underline,
    Strike,
    Bold,
    Italic,
}

/// The marks of a run, from the outside to the inside.
fn marks_of(run: &Run) -> Vec<Mark> {
    let mut marks = Vec::new();
    if let Some(url) = &run.link {
        marks.push(Mark::Link(url.clone()));
    }
    if run.underline {
        marks.push(Mark::Underline);
    }
    if run.strike {
        marks.push(Mark::Strike);
    }
    if run.bold {
        marks.push(Mark::Bold);
    }
    if run.italic {
        marks.push(Mark::Italic);
    }
    marks
}

#[derive(Default)]
struct Out {
    text: String,
    /// The last thing written is a bare `!`.
    bang: bool,
}

impl Out {
    fn delimiter(&mut self, s: &str) {
        self.text.push_str(s);
        self.bang = false;
    }

    fn open(&mut self, mark: &Mark) {
        match mark {
            Mark::Link(_) => {
                if self.bang {
                    // A `!` right before a `[` would read as an image marker.
                    self.text.pop();
                    self.text.push_str("\\!");
                }
                self.delimiter("[");
            }
            Mark::Underline => self.delimiter("++"),
            Mark::Strike => self.delimiter("~~"),
            Mark::Bold => self.delimiter("**"),
            Mark::Italic => self.delimiter("*"),
        }
    }

    fn close(&mut self, mark: &Mark) {
        match mark {
            Mark::Link(url) => {
                self.delimiter("](");
                for c in url.chars() {
                    if matches!(c, '\\' | '(' | ')') {
                        self.text.push('\\');
                    }
                    self.text.push(c);
                }
                self.delimiter(")");
            }
            Mark::Underline => self.delimiter("++"),
            Mark::Strike => self.delimiter("~~"),
            Mark::Bold => self.delimiter("**"),
            Mark::Italic => self.delimiter("*"),
        }
    }

    fn literal(&mut self, s: &str) {
        for c in s.chars() {
            if matches!(c, '\\' | '*' | '+' | '~' | '[' | ']') {
                self.text.push('\\');
            }
            self.text.push(c);
            self.bang = c == '!';
        }
    }
}

fn write_runs(runs: &[Run]) -> String {
    let mut out = Out::default();
    let mut open: Vec<Mark> = Vec::new();
    for run in runs {
        let target = marks_of(run);
        let shared = open.iter().zip(&target).take_while(|(a, b)| a == b).count();
        while open.len() > shared {
            if let Some(mark) = open.pop() {
                out.close(&mark);
            }
        }
        for mark in &target[shared..] {
            out.open(mark);
            open.push(mark.clone());
        }
        out.literal(&run.text);
    }
    while let Some(mark) = open.pop() {
        out.close(&mark);
    }
    out.text
}

fn write_paragraph(p: &Paragraph) -> String {
    let mut body = write_runs(&p.runs);
    // Plain text that would be read as a marker at the start of the line is written escaped.
    if p.block == Block::Plain && body.starts_with(['#', '-', ':']) {
        body.insert(0, '\\');
    }
    let align = match p.align {
        Align::Left => "",
        Align::Center => "::center::",
        Align::Right => "::right::",
    };
    let block = match p.block {
        Block::Plain => "",
        Block::H1 => "#",
        Block::H2 => "##",
        Block::H3 => "###",
        Block::Bullet => "-",
    };
    [align, block, body.as_str()]
        .into_iter()
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

/// The canonical string of a structure (normalized first).
pub fn write(text: &RichText) -> String {
    normalize(text.clone())
        .paragraphs
        .iter()
        .map(write_paragraph)
        .collect::<Vec<_>>()
        .join("\n")
}

/// The canonical form of any string: `write(read(text))`. What the core stores for a text.
pub fn canonical(text: &str) -> String {
    write(&read(text))
}

/// The most characters a pasted plain text keeps (`clipboard`, "Pasting what this application did
/// not copy").
pub const PASTED_TEXT_LIMIT: usize = 10_000;

/// The canonical text of a plain text that the user pasted, and whether it was cut: every line is
/// a plain paragraph, so a character of the format is written after a backslash and reads back as
/// typed. The line breaks (CRLF, CR, LF) are normalized to one line feed, the ones at the end are
/// dropped, the empty lines between two others are kept, and the text is cut after its
/// [`PASTED_TEXT_LIMIT`]th Unicode character (counted after the normalization, so a character
/// outside the basic plane is never split). `None` when nothing but spaces and line breaks is
/// left.
pub fn from_plain(input: &str) -> Option<(String, bool)> {
    let normalized = input.replace("\r\n", "\n").replace('\r', "\n");
    let body = normalized.trim_end_matches('\n');
    if body.trim().is_empty() {
        return None;
    }
    let cut = body.chars().count() > PASTED_TEXT_LIMIT;
    let kept = if cut {
        let end = body
            .char_indices()
            .nth(PASTED_TEXT_LIMIT)
            .map_or(body.len(), |(i, _)| i);
        body[..end].trim_end_matches('\n')
    } else {
        body
    };
    if kept.trim().is_empty() {
        return None;
    }
    let paragraphs = kept
        .split('\n')
        .map(|line| Paragraph {
            runs: vec![Run {
                text: line.to_owned(),
                ..Run::default()
            }],
            ..Paragraph::default()
        })
        .collect();
    Some((write(&RichText { paragraphs }), cut))
}

/// True when a paragraph holds no character.
fn empty(p: &Paragraph) -> bool {
    p.runs.iter().all(|r| r.text.is_empty())
}

fn drop_trailing_empty(paragraphs: &mut Vec<Paragraph>) {
    while paragraphs.last().is_some_and(empty) {
        paragraphs.pop();
    }
}

/// The text of a paste cut after `limit` drawn characters, and whether it was cut. The
/// characters counted are those of the runs plus one per paragraph break (the markers of the
/// format are not counted); the runs and marks of what is kept are unchanged, so a cut inside a
/// link keeps the link on the kept text. The empty paragraphs at the end are dropped, before and
/// after the cut; `None` when nothing but spaces is left.
pub fn cut(text: RichText, limit: usize) -> Option<(RichText, bool)> {
    let mut source = text.paragraphs;
    drop_trailing_empty(&mut source);
    let mut budget = limit;
    let mut cut = false;
    let mut kept: Vec<Paragraph> = Vec::new();
    'paragraphs: for (i, paragraph) in source.into_iter().enumerate() {
        if i > 0 {
            if budget == 0 {
                cut = true;
                break;
            }
            budget -= 1;
        }
        let mut runs = Vec::new();
        for mut run in paragraph.runs {
            let n = run.text.chars().count();
            if n > budget {
                let end = run
                    .text
                    .char_indices()
                    .nth(budget)
                    .map_or(run.text.len(), |(at, _)| at);
                run.text.truncate(end);
                runs.push(run);
                kept.push(Paragraph { runs, ..paragraph });
                cut = true;
                break 'paragraphs;
            }
            budget -= n;
            runs.push(run);
        }
        kept.push(Paragraph { runs, ..paragraph });
    }
    drop_trailing_empty(&mut kept);
    let blank = kept
        .iter()
        .flat_map(|p| &p.runs)
        .all(|r| r.text.trim().is_empty());
    (!blank).then_some((RichText { paragraphs: kept }, cut))
}

/// The plain paragraphs of a plain text, every character as typed: the line breaks (CRLF, CR,
/// LF) separate paragraphs and those at the end are dropped.
fn plain_paragraphs(input: &str) -> RichText {
    let normalized = input.replace("\r\n", "\n").replace('\r', "\n");
    let paragraphs = normalized
        .trim_end_matches('\n')
        .split('\n')
        .map(|line| Paragraph {
            runs: vec![Run {
                text: line.to_owned(),
                ..Run::default()
            }],
            ..Paragraph::default()
        })
        .collect();
    RichText { paragraphs }
}

/// The canonical text of a pasted plain text, read as Markdown when it holds a construct and as
/// typed otherwise, and whether it was cut at [`PASTED_TEXT_LIMIT`]; `None` when it is blank.
/// A text with no construct gives exactly what [`from_plain`] gives.
pub fn from_pasted_plain(input: &str) -> Option<(String, bool)> {
    let (text, was_cut) = cut(pasted_plain_structure(input), PASTED_TEXT_LIMIT)?;
    Some((write(&text), was_cut))
}

/// The canonical text of a structure pasted from HTML (normalized again here, so a link of
/// another scheme is dropped whatever the page did), and whether it was cut; `None` when it
/// holds no text.
pub fn from_pasted_rich(text: RichText) -> Option<(String, bool)> {
    let (text, was_cut) = cut(normalize(text), PASTED_TEXT_LIMIT)?;
    Some((write(&text), was_cut))
}

/// The structure of a pasted plain text, for the editor: Markdown when it holds a construct,
/// plain paragraphs otherwise, never cut.
pub fn pasted_plain_structure(input: &str) -> RichText {
    crate::markdown::read_markdown(input).unwrap_or_else(|| plain_paragraphs(input))
}
