//! The Markdown reader of a pasted plain text (paste-markdown, spec `clipboard`, "A pasted
//! Markdown text is read as formatting"): a pure function of the core, `None` when the text is to
//! be pasted as typed.

use board_core::markdown::read_markdown;
use board_core::richtext::{Align, Block, Paragraph, RichText, Run, write};

fn run(text: &str) -> Run {
    Run {
        text: text.to_owned(),
        ..Run::default()
    }
}

fn bold(text: &str) -> Run {
    Run {
        bold: true,
        ..run(text)
    }
}

fn para(runs: Vec<Run>) -> Paragraph {
    Paragraph {
        align: Align::Left,
        block: Block::Plain,
        runs,
    }
}

fn rich(paragraphs: Vec<Paragraph>) -> RichText {
    RichText { paragraphs }
}

/// The written text of what the reader gives, `None` when the text is pasted as typed.
fn written(input: &str) -> Option<String> {
    read_markdown(input).map(|text| write(&text))
}

/// A pasted Markdown text is read as formatting › Markdown marks are converted
#[test]
fn markdown_marks_are_converted() {
    assert_eq!(
        written("**gras** __fort__ *penché* _incliné_ ~~barré~~ ***les deux***").as_deref(),
        Some("**gras** **fort** *penché* *incliné* ~~barré~~ ***les deux***")
    );
}

/// A pasted Markdown text is read as formatting › A Markdown link is converted
#[test]
fn a_markdown_link_is_converted() {
    assert_eq!(
        written("Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)").as_deref(),
        Some("Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)")
    );
}

/// A pasted Markdown text is read as formatting › A Markdown link of another scheme keeps its
/// text only
#[test]
fn a_markdown_link_of_another_scheme_keeps_its_text_only() {
    assert_eq!(
        written("**Note** [clic](javascript:alert(1))").as_deref(),
        Some("**Note** clic")
    );
}

/// A pasted Markdown text is read as formatting › A Markdown image is dropped
#[test]
fn a_markdown_image_is_dropped() {
    assert_eq!(
        written("**Plan** ![logo](https://unfix.com/logo.png) fin").as_deref(),
        Some("**Plan**  fin")
    );
}

/// A pasted Markdown text is read as formatting › An isolated star or underscore is never
/// converted
#[test]
fn an_isolated_star_or_underscore_is_never_converted() {
    assert_eq!(
        read_markdown("**Prix** : 2*3*4 = 24, a * b, snake_case_name et _x"),
        Some(rich(vec![para(vec![
            bold("Prix"),
            run(" : 2*3*4 = 24, a * b, snake_case_name et _x"),
        ])]))
    );
}

/// A pasted Markdown text is read as formatting › A backslash escapes a Markdown character
#[test]
fn a_backslash_escapes_a_markdown_character() {
    assert_eq!(
        read_markdown("**gras** et \\*étoiles\\*"),
        Some(rich(vec![para(vec![bold("gras"), run(" et *étoiles*")])]))
    );
}

/// A pasted Markdown text is read as formatting › A text with no Markdown construct is pasted as
/// typed
#[test]
fn a_text_with_no_markdown_construct_is_pasted_as_typed() {
    assert_eq!(read_markdown("Prix: 2*3 et snake_case"), None);
}

fn bullet(runs: Vec<Run>) -> Paragraph {
    Paragraph {
        block: Block::Bullet,
        ..para(runs)
    }
}

/// A pasted Markdown text is read as formatting › Markdown bullets become flat bullets
#[test]
fn markdown_bullets_become_flat_bullets() {
    assert_eq!(
        read_markdown("- Un\n* Deux\n+ Trois\n    - Sous"),
        Some(rich(vec![
            bullet(vec![run("Un")]),
            bullet(vec![run("Deux")]),
            bullet(vec![run("Trois")]),
            bullet(vec![run("Sous")]),
        ]))
    );
}

/// A pasted Markdown text is read as formatting › Markdown numbered lines stay numbered lines
///
/// A numbered line alone is a construct: the text `1. Un` is read as Markdown.
#[test]
fn markdown_numbered_lines_stay_numbered_lines() {
    assert_eq!(
        read_markdown("1. Un\n2. **Deux**\n   3. Trois"),
        Some(rich(vec![
            para(vec![run("1. Un")]),
            para(vec![run("2. "), bold("Deux")]),
            para(vec![run("3. Trois")]),
        ]))
    );
    assert_eq!(
        read_markdown("1. Un"),
        Some(rich(vec![para(vec![run("1. Un")])]))
    );
}

/// A pasted Markdown text is read as formatting › Markdown headings become bold lines
#[test]
fn markdown_headings_become_bold_lines() {
    let text = read_markdown("# Titre\n###### Petit\n#pas-un-titre").expect("Markdown");
    assert_eq!(
        text,
        rich(vec![
            para(vec![bold("Titre")]),
            para(vec![bold("Petit")]),
            para(vec![run("#pas-un-titre")]),
        ])
    );
    assert_eq!(write(&text), "**Titre**\n**Petit**\n\\#pas-un-titre");
}

/// A pasted Markdown text is read as formatting › A Markdown table is flattened with its header
/// in bold
///
/// A line with a `|` and no separator line after it is not a table: it stays as typed.
#[test]
fn a_markdown_table_is_flattened_with_its_header_in_bold() {
    assert_eq!(
        written("| Équipe | Rôle |\n|---|:--:|\n| Ops | **Run** |\n| Dev | a \\| b |").as_deref(),
        Some("**Équipe — Rôle**\nOps — **Run**\nDev — a | b")
    );
    assert_eq!(
        written("**Note**\n| Ops | Run |").as_deref(),
        Some("**Note**\n| Ops | Run |")
    );
}

/// A pasted Markdown text is read as formatting › A fenced code block is pasted raw
///
/// A fence of tildes, and a fence indented by three spaces, are fences too.
#[test]
fn a_fenced_code_block_is_pasted_raw() {
    assert_eq!(read_markdown("```\n**gras**\n- point\n```"), None);
    assert_eq!(read_markdown("~~~\n**gras**\n~~~"), None);
    assert_eq!(
        read_markdown("**avant**\n   ```rust\n- point\n   ```"),
        None
    );
}

/// A pasted Markdown text is read as formatting › A text that is mostly code is pasted raw
///
/// A list nested with four spaces is not code: its lines are bullets.
#[test]
fn a_text_that_is_mostly_code_is_pasted_raw() {
    assert_eq!(
        read_markdown("const a = 2 * 3;\nif (a) {\n  **b** = a;\n}"),
        None
    );
    assert!(read_markdown("- a\n    - b").is_some());
}
