//! The Markdown reader of a pasted plain text (paste-markdown, design D2; spec `clipboard`, "A
//! pasted Markdown text is read as formatting").
//!
//! The rules are narrower than CommonMark on purpose: every line is a paragraph, a delimiter
//! opens and closes only at a word boundary (so `2*3*4` and `snake_case_name` stay as typed), and
//! a text is read as Markdown only when the reading finds at least one construct. Detection and
//! reading are the same pass: `read_markdown` answers `None` when nothing was found.

use crate::richtext::{self, Block, Paragraph, RichText, Run, valid_link};

/// The structure of a pasted plain text read as Markdown, or `None` when it is pasted as typed.
pub fn read_markdown(input: &str) -> Option<RichText> {
    let normalized = input.replace("\r\n", "\n").replace('\r', "\n");
    let body = normalized.trim_end_matches('\n');
    let lines: Vec<&str> = body.split('\n').collect();
    if lines.iter().any(|l| fence(l)) || mostly_code(&lines) {
        return None;
    }
    let mut found = false;
    let mut paragraphs: Vec<Paragraph> = Vec::new();
    let mut i = 0;
    while i < lines.len() {
        if has_pipe(lines[i]) && lines.get(i + 1).is_some_and(|l| separator(l)) {
            found = true;
            paragraphs.extend(row(lines[i], true));
            i += 2;
            while i < lines.len() && has_pipe(lines[i]) {
                paragraphs.extend(row(lines[i], false));
                i += 1;
            }
            continue;
        }
        let (paragraph, construct) = read_line(lines[i]);
        found |= construct;
        paragraphs.push(paragraph);
        i += 1;
    }
    found.then(|| richtext::normalize(RichText { paragraphs }))
}

// ---------------------------------------------------------------- code

/// A line that opens or closes a fenced code block: three backticks or three tildes after at most
/// three spaces.
fn fence(line: &str) -> bool {
    let rest = line.trim_start_matches(' ');
    line.len() - rest.len() <= 3 && (rest.starts_with("```") || rest.starts_with("~~~"))
}

/// True when at least half of the lines that are not blank look like code: they end with `;`,
/// `{` or `}`, or start with a tab or four spaces and are not a bullet or a numbered line.
fn mostly_code(lines: &[&str]) -> bool {
    let filled: Vec<&&str> = lines.iter().filter(|l| !l.trim().is_empty()).collect();
    let code = filled
        .iter()
        .filter(|line| {
            let end = line.trim_end();
            let indented = line.starts_with('\t') || line.starts_with("    ");
            let item = {
                let rest = line.trim_start_matches([' ', '\t']);
                ["- ", "* ", "+ "].iter().any(|b| rest.starts_with(b)) || numbered(rest).is_some()
            };
            end.ends_with([';', '{', '}']) || (indented && !item)
        })
        .count();
    !filled.is_empty() && code * 2 >= filled.len()
}

// ---------------------------------------------------------------- tables

/// The cells of a line, split on the `|` that are not escaped, each trimmed, still escaped.
fn cells(line: &str) -> Vec<String> {
    let mut cells = vec![String::new()];
    let mut chars = line.chars();
    while let Some(c) = chars.next() {
        match c {
            '\\' => {
                let cell = cells.last_mut().expect("one cell at least");
                cell.push(c);
                if let Some(next) = chars.next() {
                    cell.push(next);
                }
            }
            '|' => cells.push(String::new()),
            _ => cells.last_mut().expect("one cell at least").push(c),
        }
    }
    cells.iter().map(|c| c.trim().to_owned()).collect()
}

fn has_pipe(line: &str) -> bool {
    cells(line).len() > 1
}

/// A separator line of a table: `|`, `-`, `:` and spaces, with a `-` in every cell.
fn separator(line: &str) -> bool {
    line.contains('|')
        && line
            .chars()
            .all(|c| matches!(c, '|' | '-' | ':' | ' ' | '\t'))
        && cells(line)
            .iter()
            .filter(|c| !c.is_empty())
            .all(|c| c.contains('-'))
        && line.contains('-')
}

/// The paragraph of a row: its cells that are not empty joined by an em dash, bold for the
/// header; `None` for a row with no text.
fn row(line: &str, header: bool) -> Option<Paragraph> {
    let mut runs: Vec<Run> = Vec::new();
    for cell in cells(line).iter().filter(|c| !c.is_empty()) {
        if !runs.is_empty() {
            runs.push(plain(" — "));
        }
        runs.extend(read_inline(cell).runs);
    }
    if runs.is_empty() {
        return None;
    }
    if header {
        runs.iter_mut().for_each(|r| r.bold = true);
    }
    Some(Paragraph {
        runs,
        ..Paragraph::default()
    })
}

// ---------------------------------------------------------------- lines

/// The paragraph of one line, and whether a construct of Markdown was read in it.
fn read_line(line: &str) -> (Paragraph, bool) {
    let indented = line.trim_start_matches([' ', '\t']);
    for bullet in ["- ", "* ", "+ "] {
        if let Some(rest) = indented.strip_prefix(bullet) {
            let inline = read_inline(rest);
            let paragraph = Paragraph {
                block: Block::Bullet,
                runs: inline.runs,
                ..Paragraph::default()
            };
            return (paragraph, true);
        }
    }
    if let Some((number, rest)) = numbered(indented) {
        let mut runs = vec![plain(&format!("{number}. "))];
        runs.extend(read_inline(rest).runs);
        let paragraph = Paragraph {
            runs,
            ..Paragraph::default()
        };
        return (paragraph, true);
    }
    if let Some(rest) = heading(line) {
        let mut runs = read_inline(rest).runs;
        runs.iter_mut().for_each(|r| r.bold = true);
        let paragraph = Paragraph {
            runs,
            ..Paragraph::default()
        };
        return (paragraph, true);
    }
    let inline = read_inline(line);
    let paragraph = Paragraph {
        runs: inline.runs,
        ..Paragraph::default()
    };
    (paragraph, inline.found)
}

/// A line that starts with a whole number, a period and a space: the number and the rest.
fn numbered(line: &str) -> Option<(&str, &str)> {
    let digits = line.len() - line.trim_start_matches(|c: char| c.is_ascii_digit()).len();
    if digits == 0 {
        return None;
    }
    let rest = line[digits..].strip_prefix(". ")?;
    Some((&line[..digits], rest))
}

/// A line that starts with one to six `#` and a space: the rest.
fn heading(line: &str) -> Option<&str> {
    let hashes = line.len() - line.trim_start_matches('#').len();
    if !(1..=6).contains(&hashes) {
        return None;
    }
    line[hashes..].strip_prefix(' ')
}

// ---------------------------------------------------------------- inline

/// The runs of a line or a cell, and whether a construct of Markdown was read in it.
struct Inline {
    runs: Vec<Run>,
    found: bool,
}

#[derive(Clone, Copy)]
enum Mark {
    Bold,
    Italic,
    Strike,
}

enum Tok {
    Text(Vec<Run>),
    /// A run of `count` identical delimiter characters, and whether the boundary rules let it
    /// open (whether it closes is used when it is read, by `resolve`).
    Delim {
        ch: char,
        count: usize,
        open: bool,
    },
}

fn plain(text: &str) -> Run {
    Run {
        text: text.to_owned(),
        ..Run::default()
    }
}

fn push_text(toks: &mut Vec<Tok>, text: &str) {
    if let Some(Tok::Text(runs)) = toks.last_mut() {
        if let Some(last) = runs.last_mut().filter(|r| **r == plain(&r.text)) {
            last.text.push_str(text);
            return;
        }
        runs.push(plain(text));
        return;
    }
    toks.push(Tok::Text(vec![plain(text)]));
}

fn apply(run: &mut Run, mark: Mark) {
    match mark {
        Mark::Bold => run.bold = true,
        Mark::Italic => run.italic = true,
        Mark::Strike => run.strike = true,
    }
}

/// The ASCII punctuation a backslash escapes.
fn escapable(c: char) -> bool {
    c.is_ascii_punctuation()
}

/// The index of the `]` that closes the `[` at `start`, nested brackets and escapes allowed.
fn closing_bracket(chars: &[char], start: usize) -> Option<usize> {
    let mut depth = 0usize;
    let mut i = start;
    while i < chars.len() {
        match chars[i] {
            '\\' => i += 1,
            '[' => depth += 1,
            ']' => {
                depth -= 1;
                if depth == 0 {
                    return Some(i);
                }
            }
            _ => {}
        }
        i += 1;
    }
    None
}

/// The address of a link starting at the `(` at `start`: no space, balanced parentheses. Returns
/// it with the index after the closing parenthesis.
fn address(chars: &[char], start: usize) -> Option<(String, usize)> {
    if chars.get(start) != Some(&'(') {
        return None;
    }
    let mut depth = 1usize;
    let mut url = String::new();
    let mut i = start + 1;
    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() {
            return None;
        }
        match c {
            '(' => depth += 1,
            ')' => {
                depth -= 1;
                if depth == 0 {
                    return Some((url, i + 1));
                }
            }
            _ => {}
        }
        url.push(c);
        i += 1;
    }
    None
}

/// A `[text](address)` starting at the `[` at `start`: the text, the address and the index after it.
fn bracketed(chars: &[char], start: usize) -> Option<(String, String, usize)> {
    let end = closing_bracket(chars, start)?;
    let (url, next) = address(chars, end + 1)?;
    Some((chars[start + 1..end].iter().collect(), url, next))
}

fn read_inline(line: &str) -> Inline {
    let chars: Vec<char> = line.chars().collect();
    let mut toks: Vec<Tok> = Vec::new();
    let mut found = false;
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        match c {
            '\\' if chars.get(i + 1).is_some_and(|&n| escapable(n)) => {
                push_text(&mut toks, &chars[i + 1].to_string());
                i += 2;
            }
            '!' if chars.get(i + 1) == Some(&'[') => {
                if let Some((_, _, next)) = bracketed(&chars, i + 1) {
                    found = true;
                    i = next;
                } else {
                    push_text(&mut toks, "!");
                    i += 1;
                }
            }
            '[' => {
                if let Some((text, url, next)) = bracketed(&chars, i) {
                    found = true;
                    let mut inner = read_inline(&text).runs;
                    if valid_link(&url) {
                        for run in &mut inner {
                            run.link = Some(url.clone());
                        }
                    }
                    toks.push(Tok::Text(inner));
                    i = next;
                } else {
                    push_text(&mut toks, "[");
                    i += 1;
                }
            }
            '*' | '_' | '~' => {
                let count = chars[i..].iter().take_while(|&&x| x == c).count();
                let prev = i.checked_sub(1).map(|p| chars[p]);
                let next = chars.get(i + count).copied();
                let usable = if c == '~' { count == 2 } else { count <= 3 };
                let open = usable
                    && next.is_some_and(|n| !n.is_whitespace())
                    && !prev.is_some_and(char::is_alphanumeric);
                let close = usable
                    && prev.is_some_and(|p| !p.is_whitespace())
                    && !next.is_some_and(char::is_alphanumeric);
                toks.push(Tok::Delim { ch: c, count, open });
                if close {
                    found |= resolve(&mut toks);
                }
                i += count;
            }
            _ => {
                push_text(&mut toks, &c.to_string());
                i += 1;
            }
        }
    }
    let mut runs = Vec::new();
    for tok in toks {
        match tok {
            Tok::Text(r) => runs.extend(r),
            Tok::Delim { ch, count, .. } => runs.push(plain(&ch.to_string().repeat(count))),
        }
    }
    Inline { runs, found }
}

/// Matches the closer just pushed (the last token) against the nearest openers of the same
/// character. Returns whether a mark was made.
fn resolve(toks: &mut [Tok]) -> bool {
    let last = toks.len() - 1;
    let mut made = false;
    loop {
        let Tok::Delim { ch, count, .. } = toks[last] else {
            return made;
        };
        if count == 0 {
            return made;
        }
        let Some(opener) = (0..last).rev().find(|&j| {
            matches!(toks[j], Tok::Delim { ch: o, count: n, open: true, .. } if o == ch && n > 0)
        }) else {
            return made;
        };
        let Tok::Delim {
            count: open_count, ..
        } = toks[opener]
        else {
            return made;
        };
        let (n, mark) = match ch {
            '~' => (2, Mark::Strike),
            _ if open_count >= 2 && count >= 2 => (2, Mark::Bold),
            _ => (1, Mark::Italic),
        };
        for tok in &mut toks[opener + 1..last] {
            if let Tok::Delim { ch, count, .. } = *tok {
                *tok = Tok::Text(vec![plain(&ch.to_string().repeat(count))]);
            }
            if let Tok::Text(runs) = tok {
                runs.iter_mut().for_each(|r| apply(r, mark));
            }
        }
        for at in [opener, last] {
            if let Tok::Delim { count, .. } = &mut toks[at] {
                *count -= n;
            }
        }
        made = true;
    }
}
