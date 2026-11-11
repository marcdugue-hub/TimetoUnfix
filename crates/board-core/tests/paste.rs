//! The text of a paste (paste-markdown, design D2, shared tail; spec `clipboard`, "Pasting what
//! this application did not copy"): a plain text read as Markdown or as typed, a structure from
//! HTML, both cut after 10 000 drawn characters and written canonically.

use board_core::richtext::{
    Align, Block, Paragraph, RichText, Run, from_pasted_plain, from_pasted_rich, from_plain,
};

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

fn link(text: &str, url: &str) -> Run {
    Run {
        link: Some(url.to_owned()),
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

/// Pasting what this application did not copy › The markers of the format are not counted
#[test]
fn the_markers_of_the_format_are_not_counted() {
    let letters = "a".repeat(10_000);
    assert_eq!(
        from_pasted_plain(&format!("**{letters}**")),
        Some((format!("**{letters}**"), false))
    );
}

/// Pasting what this application did not copy › A long formatted HTML is cut with a message
///
/// A cut inside a link keeps the link on the kept text.
#[test]
fn a_long_formatted_html_is_cut_with_a_message() {
    let text = rich(vec![para(vec![bold(&"a".repeat(12_000))])]);
    assert_eq!(
        from_pasted_rich(text),
        Some((format!("**{}**", "a".repeat(10_000)), true))
    );
    let text = rich(vec![para(vec![
        run(&"x".repeat(9_990)),
        link(&"y".repeat(20), "https://unfix.com"),
    ])]);
    assert_eq!(
        from_pasted_rich(text),
        Some((
            format!(
                "{}[{}](https://unfix.com)",
                "x".repeat(9_990),
                "y".repeat(10)
            ),
            true
        ))
    );
}

/// Pasting what this application did not copy › A longer text is cut with a message
///
/// A text with no Markdown construct is pasted exactly as before: the cut counts one character
/// per normalized line break, and a character outside the basic plane at the cut is never split.
#[test]
fn a_longer_text_is_cut_with_a_message() {
    let samples = [
        "a".repeat(12_000),
        "a".repeat(10_000),
        "a\r\n".repeat(5_000),
        format!("{}b", "a\r\n".repeat(5_000)),
        format!("{}😀b", "a".repeat(9_999)),
        format!("{}\n\n\nfin", "a".repeat(9_999)),
        "Prix: 2*3 et snake_case\r\na # b\n".to_owned(),
        "Un\n\nDeux\n".to_owned(),
        "Un\n   ".to_owned(),
    ];
    for input in samples {
        let expected = from_plain(&input);
        assert!(expected.is_some(), "{input:?}");
        assert_eq!(from_pasted_plain(&input), expected, "{input:?}");
    }
    let (_, cut) = from_pasted_plain(&"a".repeat(12_000)).expect("a text");
    assert!(cut);
}

/// Pasting what this application did not copy › A blank text pastes nothing
#[test]
fn a_blank_text_pastes_nothing() {
    for input in ["", "   ", "\n", "  \r\n \n\t ", "\n\n\n"] {
        assert_eq!(from_pasted_plain(input), None, "{input:?}");
    }
    assert_eq!(from_pasted_rich(rich(vec![])), None);
    assert_eq!(
        from_pasted_rich(rich(vec![
            para(vec![run(""), bold("")]),
            para(vec![]),
            para(vec![run("  "), bold(" ")]),
        ])),
        None
    );
}

/// Pasting what this application did not copy › HTML is read for its formatting
///
/// The structure from HTML is normalized again in the core: a link of another scheme is dropped.
#[test]
fn html_is_read_for_its_formatting() {
    assert_eq!(
        from_pasted_rich(rich(vec![para(vec![
            bold("Bonjour"),
            run(" "),
            link("le lien", "https://example.com"),
            run(" "),
            link("clic", "javascript:alert(1)"),
        ])])),
        Some((
            "**Bonjour** [le lien](https://example.com) clic".to_owned(),
            false
        ))
    );
}
