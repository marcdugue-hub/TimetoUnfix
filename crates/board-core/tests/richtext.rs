//! The text format (rich-post-it, spec `rich-text`, "Text is stored as one string in a
//! Markdown-inspired format"): the reader is total, the writer is canonical, and the two agree.
//!
//! The tests of the round trip use a fixed pseudo-random sequence: the core has no random
//! source, and a failure must be reproducible.

use board_core::richtext::{
    Align, Block, Paragraph, RichText, Run, canonical, from_plain, link_address, normalize, read,
    write,
};

// ---------------------------------------------------------------- builders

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

fn italic(text: &str) -> Run {
    Run {
        italic: true,
        ..run(text)
    }
}

fn underline(text: &str) -> Run {
    Run {
        underline: true,
        ..run(text)
    }
}

fn strike(text: &str) -> Run {
    Run {
        strike: true,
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

fn block(block: Block, runs: Vec<Run>) -> Paragraph {
    Paragraph {
        block,
        ..para(runs)
    }
}

fn aligned(align: Align, mut p: Paragraph) -> Paragraph {
    p.align = align;
    p
}

fn text(paragraphs: Vec<Paragraph>) -> RichText {
    RichText { paragraphs }
}

/// The characters a structure shows, paragraphs joined by a line feed.
fn shown(t: &RichText) -> String {
    t.paragraphs
        .iter()
        .map(|p| p.runs.iter().map(|r| r.text.as_str()).collect::<String>())
        .collect::<Vec<_>>()
        .join("\n")
}

// ---------------------------------------------------------------- the reader

#[test]
fn the_reader_reads_every_inline_marker() {
    assert_eq!(
        read("un **deux** *trois* ++quatre++"),
        text(vec![para(vec![
            run("un "),
            bold("deux"),
            run(" "),
            italic("trois"),
            run(" "),
            underline("quatre"),
        ])])
    );
}

#[test]
fn the_reader_reads_nested_marks() {
    let both = Run {
        bold: true,
        italic: true,
        ..run("x")
    };
    assert_eq!(read("***x***"), text(vec![para(vec![both.clone()])]));
    let all = Run {
        underline: true,
        ..both
    };
    assert_eq!(read("++***x***++"), text(vec![para(vec![all])]));
}

#[test]
fn the_reader_reads_headings_bullets_and_plain_lines() {
    assert_eq!(
        read("# Un\n## Deux\n### Trois\n- Point\nPlain"),
        text(vec![
            block(Block::H1, vec![run("Un")]),
            block(Block::H2, vec![run("Deux")]),
            block(Block::H3, vec![run("Trois")]),
            block(Block::Bullet, vec![run("Point")]),
            para(vec![run("Plain")]),
        ])
    );
}

#[test]
fn a_marker_with_nothing_after_it_is_an_empty_heading_or_bullet() {
    assert_eq!(
        read("#\n-"),
        text(vec![block(Block::H1, vec![]), block(Block::Bullet, vec![])])
    );
}

#[test]
fn four_hashes_or_a_marker_without_a_space_are_text() {
    assert_eq!(shown(&read("#### x")), "#### x");
    assert_eq!(shown(&read("#x")), "#x");
    assert_eq!(shown(&read("-x")), "-x");
    assert_eq!(read("#x").paragraphs[0].block, Block::Plain);
}

#[test]
fn the_reader_reads_the_alignment_marker_first_on_the_line() {
    assert_eq!(
        read("::center:: Au centre\n::right:: ## À droite\nÀ gauche"),
        text(vec![
            aligned(Align::Center, para(vec![run("Au centre")])),
            aligned(Align::Right, block(Block::H2, vec![run("À droite")])),
            para(vec![run("À gauche")]),
        ])
    );
}

#[test]
fn the_left_marker_is_read() {
    assert_eq!(read("::left:: Texte"), text(vec![para(vec![run("Texte")])]));
}

#[test]
fn an_alignment_marker_alone_on_its_line_is_an_empty_aligned_paragraph() {
    assert_eq!(
        read("::center::"),
        text(vec![aligned(Align::Center, para(vec![]))])
    );
}

#[test]
fn an_unknown_marker_or_one_without_a_space_is_text() {
    assert_eq!(shown(&read("::fin:: x")), "::fin:: x");
    assert_eq!(read("::fin:: x").paragraphs[0].align, Align::Left);
    assert_eq!(shown(&read("::center::x")), "::center::x");
    assert_eq!(read("::center::x").paragraphs[0].align, Align::Left);
}

#[test]
fn an_alignment_marker_in_the_middle_of_a_line_is_text() {
    assert_eq!(shown(&read("a ::center:: b")), "a ::center:: b");
}

#[test]
fn a_delimiter_without_a_match_is_read_as_the_characters_it_is() {
    for s in [
        "**ouvert",
        "*seul",
        "++ouvert",
        "a + b",
        "2 * 3",
        "[mal](formé",
        "texte ] seul",
        "[sans fin",
        "fin \\",
    ] {
        let got = read(s);
        assert_eq!(shown(&got), s, "{s}");
        assert!(
            got.paragraphs
                .iter()
                .flat_map(|p| &p.runs)
                .all(|r| !r.bold && !r.italic && !r.underline && r.link.is_none()),
            "{s} was formatted"
        );
    }
}

#[test]
fn an_unmatched_delimiter_does_not_hide_a_matched_one() {
    assert_eq!(
        read("**a *b* c"),
        text(vec![para(vec![run("**a "), italic("b"), run(" c")])])
    );
}

#[test]
fn a_document_may_hold_any_string() {
    let s = "**ouvert, [mal](formé, ++ ::centre:: \\";
    assert_eq!(shown(&read(s)), s);
}

#[test]
fn escapes_give_the_character_itself() {
    assert_eq!(shown(&read("\\*a\\* \\+\\+ \\[x\\] \\\\")), "*a* ++ [x] \\");
    assert_eq!(shown(&read("\\# x")), "# x");
    assert_eq!(read("\\# x").paragraphs[0].block, Block::Plain);
    assert_eq!(shown(&read("\\- x")), "- x");
    assert_eq!(shown(&read("\\::center:: x")), "::center:: x");
    assert_eq!(read("\\::center:: x").paragraphs[0].align, Align::Left);
}

#[test]
fn a_backslash_before_anything_else_is_a_backslash() {
    assert_eq!(shown(&read("a\\b")), "a\\b");
}

#[test]
fn html_and_images_are_read_as_characters() {
    for s in [
        "<b>gras</b> <script>x</script> ![i](a.png)",
        "<img src=x onerror=alert(1)>",
        "![i](a.png)",
    ] {
        let got = read(s);
        assert_eq!(shown(&got), s, "{s}");
        assert!(
            got.paragraphs
                .iter()
                .flat_map(|p| &p.runs)
                .all(|r| r.link.is_none() && !r.bold),
            "{s}"
        );
    }
}

#[test]
fn a_link_is_read_with_its_text_and_address() {
    assert_eq!(
        read("[unFIX](https://unfix.com)"),
        text(vec![para(vec![link("unFIX", "https://unfix.com")])])
    );
}

#[test]
fn http_https_and_mailto_are_accepted() {
    for url in [
        "http://a.org/x",
        "https://a.org/x?y=1&z=2",
        "mailto:a@b.org",
    ] {
        let got = read(&format!("[t]({url})"));
        assert_eq!(got.paragraphs[0].runs, vec![link("t", url)], "{url}");
    }
}

#[test]
fn a_link_of_another_scheme_keeps_its_text_and_drops_the_link() {
    for (src, kept) in [
        ("[clic](javascript:alert(1))", "clic"),
        ("[x](ftp://a.org)", "x"),
        ("[x](data:text/html,hi)", "x"),
        ("[x](a.png)", "x"),
        ("[x](//a.org)", "x"),
        ("[x](https://a b)", "x"),
    ] {
        assert_eq!(read(src), text(vec![para(vec![run(kept)])]), "{src}");
    }
}

#[test]
fn an_address_may_hold_balanced_parentheses() {
    assert_eq!(
        read("[a](https://a.org/x_(y))").paragraphs[0].runs,
        vec![link("a", "https://a.org/x_(y)")]
    );
}

#[test]
fn marks_inside_a_link_text_are_kept() {
    let r = Run {
        bold: true,
        link: Some("https://a.org".to_owned()),
        ..run("gras")
    };
    assert_eq!(
        read("[**gras**](https://a.org)").paragraphs[0].runs,
        vec![r]
    );
}

#[test]
fn the_reader_never_fails_on_any_string() {
    let mut rng = Rng(7);
    for _ in 0..4000 {
        let s = random_source(&mut rng);
        let first = read(&s);
        // Total, and what it gives is stable: reading what was written changes nothing.
        let again = read(&write(&first));
        assert_eq!(again, first, "{s:?}");
    }
}

// ---------------------------------------------------------------- the writer

#[test]
fn the_writer_writes_every_marker() {
    assert_eq!(
        write(&text(vec![para(vec![
            run("un "),
            bold("deux"),
            run(" "),
            Run {
                italic: true,
                underline: true,
                ..run("trois")
            },
        ])])),
        "un **deux** ++*trois*++"
    );
}

#[test]
fn marks_are_written_from_the_outside_in_link_underline_bold_italic() {
    let all = Run {
        bold: true,
        italic: true,
        underline: true,
        link: Some("https://a.org".to_owned()),
        ..run("mot")
    };
    assert_eq!(
        write(&text(vec![para(vec![all])])),
        "[++***mot***++](https://a.org)"
    );
    let no_link = Run {
        bold: true,
        italic: true,
        underline: true,
        ..run("mot")
    };
    assert_eq!(write(&text(vec![para(vec![no_link])])), "++***mot***++");
}

#[test]
fn bold_and_italic_together_are_three_stars() {
    let both = Run {
        bold: true,
        italic: true,
        ..run("x")
    };
    assert_eq!(write(&text(vec![para(vec![both])])), "***x***");
}

#[test]
fn headings_bullets_and_alignment_are_written_in_order() {
    assert_eq!(
        write(&text(vec![
            aligned(Align::Center, para(vec![run("Au centre")])),
            aligned(Align::Right, block(Block::H2, vec![run("À droite")])),
            block(Block::H1, vec![run("Titre")]),
            block(Block::H3, vec![run("Sous")]),
            block(Block::Bullet, vec![run("Point")]),
            para(vec![run("À gauche")]),
        ])),
        "::center:: Au centre\n::right:: ## À droite\n# Titre\n### Sous\n- Point\nÀ gauche"
    );
}

#[test]
fn the_left_marker_is_never_written() {
    let s = write(&text(vec![aligned(Align::Left, para(vec![run("a")]))]));
    assert_eq!(s, "a");
    assert!(!canonical("::left:: a").contains("::left::"));
    assert_eq!(canonical("::left:: a"), "a");
}

#[test]
fn an_empty_aligned_paragraph_is_a_marker_alone() {
    assert_eq!(
        write(&text(vec![aligned(Align::Center, para(vec![]))])),
        "::center::"
    );
    assert_eq!(write(&text(vec![block(Block::H1, vec![])])), "#");
    assert_eq!(
        write(&text(vec![aligned(
            Align::Right,
            block(Block::Bullet, vec![])
        )])),
        "::right:: -"
    );
}

#[test]
fn adjacent_runs_with_the_same_marks_are_merged() {
    let written = write(&text(vec![para(vec![
        bold("a"),
        bold("b"),
        run(""),
        bold("c"),
    ])]));
    assert_eq!(written, "**abc**");
    assert_eq!(
        normalize(text(vec![para(vec![run("a"), run("b"), bold("c")])])),
        text(vec![para(vec![run("ab"), bold("c")])])
    );
}

#[test]
fn marks_shared_by_neighbours_stay_open() {
    let bi = Run {
        bold: true,
        italic: true,
        ..run("a")
    };
    assert_eq!(write(&text(vec![para(vec![bi, bold("b")])])), "***a*b**");
}

#[test]
fn the_characters_of_the_format_are_escaped() {
    assert_eq!(
        write(&text(vec![para(vec![run(
            "2 * 3 ++ 4 [x] \\ # - ::fin::"
        )])])),
        "2 \\* 3 \\+\\+ 4 \\[x\\] \\\\ # - ::fin::"
    );
}

#[test]
fn a_line_start_that_would_be_a_marker_is_escaped() {
    for (src, want) in [
        ("# x", "\\# x"),
        ("- x", "\\- x"),
        ("::center:: x", "\\::center:: x"),
        ("#hash", "\\#hash"),
    ] {
        assert_eq!(write(&text(vec![para(vec![run(src)])])), want, "{src}");
    }
    // Reading them back gives plain paragraphs with the same characters.
    for src in ["# x", "- x", "::center:: x", "#hash", ":x", "-"] {
        let t = text(vec![para(vec![run(src)])]);
        assert_eq!(read(&write(&t)), t, "{src}");
    }
}

#[test]
fn an_exclamation_mark_before_a_link_is_escaped_and_read_back() {
    let t = text(vec![para(vec![run("Hi!"), link("x", "https://a.org")])]);
    assert_eq!(write(&t), "Hi\\![x](https://a.org)");
    assert_eq!(read(&write(&t)), t);
    // Elsewhere an exclamation mark is written as is.
    assert_eq!(write(&text(vec![para(vec![run("Alpha!")])])), "Alpha!");
}

#[test]
fn an_image_looking_text_is_written_as_text_and_read_back() {
    let t = text(vec![para(vec![run("![i](a.png)")])]);
    assert_eq!(read(&write(&t)), t);
}

#[test]
fn parentheses_and_backslashes_of_an_address_are_escaped() {
    let t = text(vec![para(vec![link("a", "https://a.org/x_(y)\\z")])]);
    assert_eq!(write(&t), "[a](https://a.org/x_\\(y\\)\\\\z)");
    assert_eq!(read(&write(&t)), t);
}

#[test]
fn an_empty_paragraph_is_kept() {
    let t = text(vec![
        para(vec![run("a")]),
        para(vec![]),
        para(vec![run("b")]),
    ]);
    assert_eq!(write(&t), "a\n\nb");
    assert_eq!(read("a\n\nb"), t);
}

#[test]
fn an_empty_string_is_one_empty_paragraph() {
    assert_eq!(read(""), text(vec![para(vec![])]));
    assert_eq!(write(&read("")), "");
    assert_eq!(write(&text(vec![])), "");
}

#[test]
fn a_link_with_an_unaccepted_address_is_dropped_by_the_writer() {
    let t = text(vec![para(vec![link("x", "javascript:alert(1)")])]);
    assert_eq!(write(&t), "x");
    let spaced = text(vec![para(vec![link("x", "https://a b")])]);
    assert_eq!(write(&spaced), "x");
}

#[test]
fn a_line_feed_inside_a_run_does_not_break_the_line() {
    assert_eq!(write(&text(vec![para(vec![run("a\nb")])])), "a b");
}

#[test]
fn canonical_is_write_of_read() {
    assert_eq!(canonical("::left:: a"), "a");
    assert_eq!(canonical("__x__"), "__x__");
    assert_eq!(canonical("*a*"), "*a*");
    assert_eq!(canonical("**a"), "\\*\\*a");
}

// ---------------------------------------------------------------- the round trip

/// A small linear congruential generator: reproducible, no external source.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        self.0 >> 33
    }

    fn below(&mut self, n: usize) -> usize {
        usize::try_from(self.next()).expect("fits") % n
    }

    fn pick<'a>(&mut self, items: &'a [&'a str]) -> &'a str {
        items[self.below(items.len())]
    }
}

const ATOMS: &[&str] = &[
    "a", "b", " ", "  ", "é", "😀", "*", "**", "***", "+", "++", "[", "]", "(", ")", "\\", "#",
    "-", ":", "::", "!", "<b>", "\"", "0", ".", "~", "~~", "\\~",
];

fn random_text(rng: &mut Rng) -> String {
    (0..rng.below(6)).map(|_| rng.pick(ATOMS)).collect()
}

const URLS: &[&str] = &[
    "https://a.org",
    "http://a.org/x_(y)",
    "mailto:a@b.org",
    "https://a.org/a*b+c[d]e\\f",
    "javascript:alert(1)",
    "ftp://a",
    "a.png",
    "https://a b",
];

fn random_structure(rng: &mut Rng) -> RichText {
    let paragraphs = (0..=rng.below(4))
        .map(|_| Paragraph {
            align: [Align::Left, Align::Center, Align::Right][rng.below(3)],
            block: [
                Block::Plain,
                Block::Plain,
                Block::H1,
                Block::H2,
                Block::H3,
                Block::Bullet,
            ][rng.below(6)],
            runs: (0..rng.below(5))
                .map(|_| Run {
                    text: random_text(rng),
                    bold: rng.below(3) == 0,
                    italic: rng.below(3) == 0,
                    underline: rng.below(3) == 0,
                    strike: rng.below(3) == 0,
                    link: (rng.below(3) == 0).then(|| rng.pick(URLS).to_owned()),
                })
                .collect(),
        })
        .collect();
    RichText { paragraphs }
}

const SOURCE_PIECES: &[&str] = &[
    "a",
    "b",
    " ",
    "\n",
    "*",
    "**",
    "***",
    "+",
    "++",
    "[",
    "]",
    "](",
    ")",
    "(",
    "\\",
    "\\*",
    "#",
    "# ",
    "## ",
    "### ",
    "- ",
    "-",
    ":",
    "::center:: ",
    "::right::",
    "::left:: ",
    "::x::",
    "!",
    "![",
    "https://a.org",
    "javascript:",
    "😀",
    "~",
    "~~",
    "\\~",
];

fn random_source(rng: &mut Rng) -> String {
    (0..rng.below(14))
        .map(|_| rng.pick(SOURCE_PIECES))
        .collect()
}

#[test]
fn reading_what_was_written_gives_back_the_structure() {
    let mut rng = Rng(42);
    for n in 0..3000 {
        let m = normalize(random_structure(&mut rng));
        let written = write(&m);
        assert_eq!(read(&written), m, "case {n}: {written:?}");
        // Normalizing twice changes nothing.
        assert_eq!(normalize(m.clone()), m, "case {n}");
    }
}

#[test]
fn writing_what_was_read_gives_back_the_canonical_string() {
    let mut rng = Rng(99);
    for n in 0..3000 {
        let canonical_string = write(&normalize(random_structure(&mut rng)));
        assert_eq!(
            write(&read(&canonical_string)),
            canonical_string,
            "case {n}: {canonical_string:?}"
        );
    }
}

#[test]
fn a_string_of_any_form_becomes_canonical_in_one_step() {
    let mut rng = Rng(1234);
    for n in 0..3000 {
        let s = random_source(&mut rng);
        let once = canonical(&s);
        assert_eq!(canonical(&once), once, "case {n}: {s:?} -> {once:?}");
    }
}

#[test]
fn canonical_strings_of_the_spec_are_fixed_points() {
    for s in [
        "un **deux** ++*trois*++",
        "++***mot***++",
        "# Titre\n### Sous-titre\n- Point",
        "::center:: Au centre\n::right:: ## À droite\nÀ gauche",
        "2 \\* 3 \\+\\+ 4 \\[x\\] \\\\ # - ::fin::",
        "a\n\nb",
        "[unFIX](https://unfix.com)",
        "[site](https://exemple.org)",
        "*ab*cd",
        "**un deux**",
    ] {
        assert_eq!(canonical(s), s, "{s}");
    }
}

// ---------------------------------------------------------------- the address of a link

#[test]
fn an_address_with_an_accepted_scheme_is_kept() {
    for url in [
        "https://unfix.com",
        "http://a.org",
        "mailto:a@b.org",
        "HTTPS://A.ORG",
    ] {
        assert_eq!(link_address(url).as_deref(), Some(url), "{url}");
    }
}

#[test]
fn an_address_with_no_scheme_is_completed_with_https() {
    assert_eq!(
        link_address("exemple.org").as_deref(),
        Some("https://exemple.org")
    );
    assert_eq!(
        link_address("  exemple.org/a?b=1 ").as_deref(),
        Some("https://exemple.org/a?b=1")
    );
    assert_eq!(
        link_address("exemple.org:8080/x").as_deref(),
        Some("https://exemple.org:8080/x")
    );
}

#[test]
fn an_address_with_another_scheme_is_refused() {
    for url in [
        "javascript:alert(1)",
        "JavaScript:alert(1)",
        "data:text/html,hi",
        "ftp://a.org",
        "file:///etc/passwd",
        "",
        "   ",
        "https://a b",
    ] {
        assert_eq!(link_address(url), None, "{url}");
    }
}

// ---------------------------------------------------------------- a pasted plain text

/// The lines a canonical text reads back as, each one plain text with no mark.
fn plain_lines(canonical: &str) -> Vec<String> {
    read(canonical)
        .paragraphs
        .iter()
        .map(|p| {
            assert_eq!(p.align, Align::Left, "{canonical:?}");
            assert_eq!(p.block, Block::Plain, "{canonical:?}");
            p.runs
                .iter()
                .map(|r| {
                    assert!(
                        !r.bold && !r.italic && !r.underline && r.link.is_none(),
                        "{canonical:?}"
                    );
                    r.text.as_str()
                })
                .collect::<String>()
        })
        .collect()
}

fn pasted(input: &str) -> (Vec<String>, bool) {
    let (text, cut) = from_plain(input).expect("a text");
    (plain_lines(&text), cut)
}

#[test]
fn all_three_line_breaks_separate_paragraphs() {
    assert_eq!(pasted("Un\r\nDeux\nTrois").0, ["Un", "Deux", "Trois"]);
    assert_eq!(pasted("Un\rDeux\rTrois").0, ["Un", "Deux", "Trois"]);
    assert_eq!(pasted("Un\nDeux\r\nTrois").0, ["Un", "Deux", "Trois"]);
}

#[test]
fn line_breaks_at_the_end_are_dropped_and_blank_lines_inside_are_kept() {
    assert_eq!(pasted("Un\n\nDeux\n").0, ["Un", "", "Deux"]);
    assert_eq!(pasted("Un\r\n\r\n\r\n").0, ["Un"]);
    assert_eq!(pasted("Un\n\n\nDeux\n\n").0, ["Un", "", "", "Deux"]);
}

#[test]
fn a_blank_or_empty_text_is_nothing() {
    for input in ["", "   ", "\n", "  \r\n \n\t ", "\n\n\n"] {
        assert_eq!(from_plain(input), None, "{input:?}");
    }
}

#[test]
fn a_text_of_exactly_ten_thousand_characters_is_not_cut() {
    let input = "a".repeat(10_000);
    let (lines, cut) = pasted(&input);
    assert!(!cut);
    assert_eq!(lines, [input]);
}

#[test]
fn a_text_of_ten_thousand_and_one_characters_is_cut() {
    let input = "a".repeat(10_001);
    let (lines, cut) = pasted(&input);
    assert!(cut);
    assert_eq!(lines, ["a".repeat(10_000)]);
}

#[test]
fn a_line_break_counts_one_character_in_the_limit() {
    // 4 999 lines of one letter and a CRLF each, then a last line: 9 999 + 1 characters.
    let crlf = "a\r\n".repeat(5_000);
    let (lines, cut) = pasted(&crlf);
    assert!(!cut, "5 000 letters and 4 999 breaks are 9 999 characters");
    assert_eq!(lines.len(), 5_000);
    // One letter more: 10 001 characters once the breaks count one each; the cut falls after the
    // last break, which is dropped as a break at the end.
    let more = format!("{crlf}b");
    let (lines, cut) = pasted(&more);
    assert!(cut);
    assert_eq!(lines.len(), 5_000);
    assert_eq!(lines.last().map(String::as_str), Some("a"));
}

#[test]
fn a_character_outside_the_basic_plane_is_never_split_at_the_cut() {
    let input = format!("{}{}", "a".repeat(9_999), "\u{1F600}\u{1F600}");
    let (lines, cut) = pasted(&input);
    assert!(cut);
    assert_eq!(lines, [format!("{}\u{1F600}", "a".repeat(9_999))]);
}

#[test]
fn a_cut_that_leaves_trailing_breaks_drops_them() {
    let input = format!("{}\n\n\nzz", "a".repeat(9_998));
    let (lines, cut) = pasted(&input);
    assert!(cut);
    assert_eq!(lines, ["a".repeat(9_998)]);
}

#[test]
fn trailing_breaks_do_not_count_in_the_limit() {
    let input = format!("{}\n\n", "a".repeat(10_000));
    let (lines, cut) = pasted(&input);
    assert!(!cut);
    assert_eq!(lines, ["a".repeat(10_000)]);
}

#[test]
fn every_format_character_reads_back_as_typed() {
    let lines = [
        "# Titre",
        "## Titre",
        "### Titre",
        "- point",
        "-",
        "**gras**",
        "*italique*",
        "++souligne++",
        "[x](y)",
        "[x](https://example.com)",
        "![x](y)",
        "::center:: centre",
        "::right:: droite",
        "::left:: gauche",
        ":: deux points",
        "a\\b",
        "\\*",
        "\\",
        "fin \\",
        "  # indent",
    ];
    let input = lines.join("\n");
    let (read_back, cut) = pasted(&input);
    assert!(!cut);
    assert_eq!(read_back, lines);
}

// ---------------------------------------------------------------- strikethrough (text-marks)

/// Text is stored as one string in a Markdown-inspired format.
#[test]
fn strikethrough_is_written() {
    assert_eq!(
        write(&text(vec![para(vec![
            run("un "),
            strike("deux"),
            run(" trois")
        ])])),
        "un ~~deux~~ trois"
    );
}

/// Text is stored as one string in a Markdown-inspired format.
#[test]
fn strikethrough_takes_its_place_in_the_fixed_order() {
    let all = Run {
        bold: true,
        italic: true,
        underline: true,
        strike: true,
        ..run("mot")
    };
    assert_eq!(
        write(&text(vec![para(vec![all.clone()])])),
        "++~~***mot***~~++"
    );
    let linked = Run {
        link: Some("https://a.org".to_owned()),
        ..all
    };
    assert_eq!(
        write(&text(vec![para(vec![linked])])),
        "[++~~***mot***~~++](https://a.org)"
    );
}

/// Text is stored as one string in a Markdown-inspired format.
#[test]
fn the_reader_reads_strikethrough() {
    assert_eq!(
        read("a ~~b~~ c"),
        text(vec![para(vec![run("a "), strike("b"), run(" c")])])
    );
    let struck_bold = Run {
        bold: true,
        ..strike("b")
    };
    assert_eq!(read("~~**b**~~"), text(vec![para(vec![struck_bold])]));
}

/// Text is stored as one string in a Markdown-inspired format.
#[test]
fn tildes_typed_as_text_are_kept_as_text() {
    let t = text(vec![para(vec![run("~~a~~ ~b \\~")])]);
    let written = write(&t);
    assert_eq!(written, "\\~\\~a\\~\\~ \\~b \\\\\\~");
    assert_eq!(read(&written), t);
}

/// Text is stored as one string in a Markdown-inspired format.
#[test]
fn a_malformed_strikethrough_is_read_as_its_characters() {
    let s = "~~~~ ~~ouvert ~ seul [a](https://unfix.com";
    assert_eq!(read(s), text(vec![para(vec![run(s)])]));
}

/// Text is stored as one string in a Markdown-inspired format.
#[test]
fn every_mark_survives_a_save_and_an_open() {
    let s = "~~a~~ [b](https://unfix.com) [++~~***c***~~++](mailto:team@unfix.com)";
    assert_eq!(canonical(s), s);
    let c = Run {
        bold: true,
        italic: true,
        underline: true,
        strike: true,
        link: Some("mailto:team@unfix.com".to_owned()),
        ..run("c")
    };
    assert_eq!(
        read(s),
        text(vec![para(vec![
            strike("a"),
            run(" "),
            link("b", "https://unfix.com"),
            run(" "),
            c,
        ])])
    );
}

/// Links.
#[test]
fn the_text_of_a_link_keeps_its_marks() {
    let s = "[**un** ~~deux~~](https://unfix.com)";
    let url = Some("https://unfix.com".to_owned());
    assert_eq!(
        read(s),
        text(vec![para(vec![
            Run {
                bold: true,
                link: url.clone(),
                ..run("un")
            },
            link(" ", "https://unfix.com"),
            Run {
                strike: true,
                link: url,
                ..run("deux")
            },
        ])])
    );
    assert_eq!(canonical(s), s);
}

/// Links.
#[test]
fn only_http_https_and_mailto_links_are_kept() {
    assert_eq!(
        canonical(
            "[a](http://unfix.com) [b](mailto:team@unfix.com) [c](ftp://unfix.com) [d](file:///etc/hosts) [e](data:text/html,x)"
        ),
        "[a](http://unfix.com) [b](mailto:team@unfix.com) c d e"
    );
}
