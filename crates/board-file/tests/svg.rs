//! `image-import`: sanitizing an SVG. Black-box tests of `board_file::image::prepare` on SVG text:
//! what is kept, what is removed, what makes the file refused, and the natural size.

use board_file::image::{ImageError, Prepared, prepare};

const NS: &str = r#"xmlns="http://www.w3.org/2000/svg""#;

fn svg(body: &str) -> String {
    format!(r#"<svg {NS} width="120" height="80">{body}</svg>"#)
}

fn run(text: &str) -> Result<Prepared, ImageError> {
    prepare(text.as_bytes())
}

fn clean(body: &str) -> String {
    let p = run(&svg(body)).expect("accepted");
    assert_eq!(p.mime, "image/svg+xml");
    String::from_utf8(p.bytes).expect("utf-8")
}

fn size(text: &str) -> (f64, f64) {
    let p = run(text).expect("accepted");
    (p.width, p.height)
}

// ----------------------------------------------------------------- removal

#[test]
fn a_script_is_removed_with_its_content() {
    let out = clean(r#"<script>window.hit = 1</script><rect width="10" height="10"/>"#);
    assert!(out.contains("<rect"), "{out}");
    assert!(!out.contains("script") && !out.contains("hit"), "{out}");
}

#[test]
fn event_handlers_are_removed() {
    let out = clean(r#"<rect width="10" height="10" onload="a()" onclick="b()" fill="red"/>"#);
    assert!(
        out.contains("<rect") && out.contains(r#"fill="red""#),
        "{out}"
    );
    assert!(
        !out.contains("onload") && !out.contains("onclick") && !out.contains("a()"),
        "{out}"
    );
}

#[test]
fn a_foreign_object_is_removed_with_its_html() {
    let out = clean(
        r#"<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml"><script>x()</script>hi</div></foreignObject><circle r="5"/>"#,
    );
    assert!(out.contains("<circle"), "{out}");
    assert!(
        !out.contains("foreignObject") && !out.contains("div") && !out.contains("hi"),
        "{out}"
    );
}

#[test]
fn an_external_reference_removes_its_element() {
    let out = clean(
        r#"<image href="https://example.com/a.png" width="5" height="5"/><use xlink:href="https://example.com/s.svg#a" xmlns:xlink="http://www.w3.org/1999/xlink"/><rect width="1" height="1"/>"#,
    );
    assert!(out.contains("<rect"), "{out}");
    assert!(
        !out.contains("example.com") && !out.contains("<image") && !out.contains("<use"),
        "{out}"
    );
    // A local file path is as external as a web address.
    let out = clean(
        r#"<image href="file:///etc/passwd"/><image href="photo.png"/><rect width="1" height="1"/>"#,
    );
    assert!(!out.contains("<image") && !out.contains("passwd"), "{out}");
}

#[test]
fn a_reference_inside_the_document_is_kept() {
    let out = clean(
        r##"<defs><linearGradient id="gradient"><stop offset="0" stop-color="red"/></linearGradient></defs><rect width="10" height="10" fill="url(#gradient)"/><use href="#r"/>"##,
    );
    assert!(
        out.contains("<linearGradient") && out.contains("<stop"),
        "{out}"
    );
    assert!(out.contains(r##"fill="url(#gradient)""##), "{out}");
    assert!(out.contains(r##"<use href="#r""##), "{out}");
}

#[test]
fn a_data_picture_is_kept_and_a_data_svg_is_not() {
    let out = clean(
        r#"<image href="data:image/png;base64,AAAA" width="5" height="5"/><image href="data:image/svg+xml;base64,AAAA" width="5" height="5"/>"#,
    );
    assert_eq!(out.matches("<image").count(), 1, "{out}");
    assert!(out.contains("data:image/png;base64,AAAA"), "{out}");
}

#[test]
fn a_javascript_address_is_removed_whatever_the_element() {
    let out = clean(
        r#"<a href="javascript:alert(1)"><text>click</text></a><rect width="1" height="1" data-x="JaVaScRiPt:alert(2)"/><rect width="2" height="2" fill="java&#9;script:x"/>"#,
    );
    assert!(!out.to_lowercase().contains("javascript:"), "{out}");
    assert!(!out.contains("<a") && !out.contains("click"), "{out}");
    assert_eq!(out.matches("<rect").count(), 2, "{out}");
}

#[test]
fn the_comments_the_metadata_and_the_instructions_are_removed() {
    let text = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?><?xml-stylesheet href="a.css"?><!-- made by Ada --><svg {NS} width="1" height="1"><!-- another --><metadata><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">Ada Lovelace</dc:creator></rdf:RDF></metadata><rect width="1" height="1"/></svg>"#
    );
    let out = String::from_utf8(run(&text).unwrap().bytes).unwrap();
    assert!(out.contains("<rect"), "{out}");
    for gone in ["Ada", "another", "metadata", "stylesheet", "<?", "<!--"] {
        assert!(!out.contains(gone), "{gone}: {out}");
    }
}

#[test]
fn foreign_namespaces_are_removed() {
    let text = format!(
        r#"<svg {NS} xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="1" height="1"><sodipodi:namedview inkscape:zoom="2"/><rect width="1" height="1" inkscape:label="x" sodipodi:nodetypes="cc"/></svg>"#
    );
    let out = String::from_utf8(run(&text).unwrap().bytes).unwrap();
    assert!(out.contains("<rect"), "{out}");
    assert!(
        !out.contains("sodipodi") && !out.contains("inkscape") && !out.contains("namedview"),
        "{out}"
    );
}

#[test]
fn an_element_the_sanitizer_does_not_know_is_removed() {
    let out = clean(
        r#"<set attributeName="href" to="javascript:x"/><animate attributeName="fill"/><iframe src="a"/><object/><embed/><audio/><video/><canvas/><circle r="1"/>"#,
    );
    assert!(out.contains("<circle"), "{out}");
    for gone in [
        "set", "animate", "iframe", "object", "embed", "audio", "video", "canvas",
    ] {
        assert!(!out.contains(&format!("<{gone}")), "{gone}: {out}");
    }
}

#[test]
fn the_markup_is_written_again_with_a_namespace_on_the_root() {
    // A prefixed document and one with no namespace both come out in the SVG namespace.
    let prefixed = r#"<s:svg xmlns:s="http://www.w3.org/2000/svg" width="3" height="3"><s:rect width="3" height="3"/></s:svg>"#;
    let out = String::from_utf8(run(prefixed).unwrap().bytes).unwrap();
    assert!(
        out.contains(r#"xmlns="http://www.w3.org/2000/svg""#) && out.contains("<rect"),
        "{out}"
    );
    assert!(!out.contains("<s:") && !out.contains("</s:"), "{out}");
    let bare = r#"<svg width="3" height="3"><rect width="3" height="3"/></svg>"#;
    let out = String::from_utf8(run(bare).unwrap().bytes).unwrap();
    assert!(
        out.contains(r#"xmlns="http://www.w3.org/2000/svg""#),
        "{out}"
    );
}

#[test]
fn text_and_escapes_survive() {
    let out = clean(r#"<text x="1" y="2">a &lt; b &amp; c</text>"#);
    assert!(out.contains("a &lt; b &amp; c"), "{out}");
}

#[test]
fn the_same_svg_gives_the_same_bytes() {
    let a = run(&svg(r#"<rect width="1" height="1"/>"#)).unwrap().bytes;
    let b = run(&svg(r#"<rect width="1" height="1"/>"#)).unwrap().bytes;
    assert_eq!(a, b);
}

// ------------------------------------------------------------------ refusal

fn refused(text: &str) -> ImageError {
    run(text).expect_err("refused")
}

#[test]
fn a_style_that_imports_is_refused() {
    assert_eq!(
        refused(&svg(
            r#"<style>@import url(https://example.com/a.css);</style><rect/>"#
        )),
        ImageError::Unsafe
    );
    assert_eq!(
        refused(&svg(r#"<style>@IMPORT "a.css";</style>"#)),
        ImageError::Unsafe
    );
}

#[test]
fn a_style_with_an_outside_url_is_refused() {
    assert_eq!(
        refused(&svg(
            r#"<rect style="fill:url(https://example.com/p.svg#a)"/>"#
        )),
        ImageError::Unsafe
    );
    assert_eq!(
        refused(&svg(r#"<style>rect { fill: url( 'p.svg#a' ) }</style>"#)),
        ImageError::Unsafe
    );
    assert_eq!(
        refused(&svg(
            r#"<style><![CDATA[@font-face { src: url(data:font/woff;base64,AA) }]]></style>"#
        )),
        ImageError::Unsafe
    );
}

#[test]
fn a_style_with_an_expression_a_javascript_or_a_backslash_is_refused() {
    for style in [
        "width: expression(alert(1))",
        "background: javascript:alert(1)",
        r"fill: u\72l(https://example.com/a)",
    ] {
        let text = svg(&format!(r#"<rect style="{style}"/>"#));
        assert_eq!(refused(&text), ImageError::Unsafe, "{style}");
    }
}

#[test]
fn a_style_that_stays_inside_the_document_is_kept() {
    let out = clean(
        r##"<style>.a { fill: url(#g); stroke: red } rect > .b { opacity: .5 }</style><rect class="a" style="fill:url('#g')"/>"##,
    );
    assert!(out.contains("<style>") && out.contains("url(#g)"), "{out}");
    assert!(out.contains("rect &gt; .b"), "{out}");
}

#[test]
fn a_document_type_with_entities_is_refused() {
    let text = format!(
        r#"<!DOCTYPE svg [<!ENTITY a "x"><!ENTITY b "&a;&a;&a;">]><svg {NS} width="1" height="1"><text>&b;</text></svg>"#
    );
    assert_eq!(refused(&text), ImageError::Unsafe);
    let external = format!(
        r#"<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg {NS}><text>&xxe;</text></svg>"#
    );
    assert_eq!(refused(&external), ImageError::Unsafe);
}

#[test]
fn a_document_type_without_entities_is_dropped() {
    let text = format!(
        r#"<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"><svg {NS} width="1" height="1"><rect width="1" height="1"/></svg>"#
    );
    let out = String::from_utf8(run(&text).unwrap().bytes).unwrap();
    assert!(
        !out.contains("DOCTYPE") && !out.contains("w3.org/Graphics"),
        "{out}"
    );
}

#[test]
fn a_file_that_is_not_well_formed_xml_is_unsupported() {
    for text in [
        "<svg",
        "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect></svg>",
        "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg><svg/>",
        "<svg xmlns=\"http://www.w3.org/2000/svg\"><text>&nope;</text></svg>",
        "<svg xmlns=\"http://www.w3.org/2000/svg\" a=\"1\" a=\"2\"/>",
        "<p:svg/>",
        "",
        "plain text",
    ] {
        assert_eq!(refused(text), ImageError::Unsupported, "{text}");
    }
    assert_eq!(
        prepare(&[0xff, 0xfe, b'<', 0, b's', 0]),
        Err(ImageError::Unsupported)
    );
}

#[test]
fn a_document_that_is_not_an_svg_is_unsupported() {
    assert_eq!(
        refused(r#"<html xmlns="http://www.w3.org/1999/xhtml"><body/></html>"#),
        ImageError::Unsupported
    );
    assert_eq!(
        refused(r#"<root xmlns="http://www.w3.org/2000/svg"/>"#),
        ImageError::Unsupported
    );
}

// ------------------------------------------------------------- natural size

#[test]
fn the_size_comes_from_width_and_height() {
    assert_eq!(size(&svg("")), (120.0, 80.0));
    assert_eq!(
        size(&format!(r#"<svg {NS} width="120px" height="80.5"/>"#)),
        (120.0, 80.5)
    );
}

#[test]
fn absolute_units_are_converted_at_96_per_inch() {
    let (w, h) = size(&format!(r#"<svg {NS} width="1in" height="72pt"/>"#));
    assert!(
        (w - 96.0).abs() < 1e-9 && (h - 96.0).abs() < 1e-9,
        "{w} {h}"
    );
    let (w, h) = size(&format!(r#"<svg {NS} width="2.54cm" height="25.4mm"/>"#));
    assert!(
        (w - 96.0).abs() < 1e-9 && (h - 96.0).abs() < 1e-9,
        "{w} {h}"
    );
    let (w, h) = size(&format!(r#"<svg {NS} width="6pc" height="1pc"/>"#));
    assert!(
        (w - 96.0).abs() < 1e-9 && (h - 16.0).abs() < 1e-9,
        "{w} {h}"
    );
}

#[test]
fn a_percentage_or_a_relative_unit_is_ignored_for_the_view_box() {
    assert_eq!(
        size(&format!(
            r#"<svg {NS} width="100%" height="2em" viewBox="0 0 50 25"/>"#
        )),
        (50.0, 25.0)
    );
}

#[test]
fn the_view_box_gives_the_size_when_there_is_no_width_or_height() {
    assert_eq!(
        size(&format!(r#"<svg {NS} viewBox="10 20 64, 32"/>"#)),
        (64.0, 32.0)
    );
}

#[test]
fn one_side_alone_takes_the_ratio_of_the_view_box() {
    assert_eq!(
        size(&format!(r#"<svg {NS} width="200" viewBox="0 0 100 50"/>"#)),
        (200.0, 100.0)
    );
}

#[test]
fn an_svg_without_a_size_is_300_by_150() {
    assert_eq!(size(&format!(r#"<svg {NS}/>"#)), (300.0, 150.0));
    assert_eq!(
        size(&format!(
            r#"<svg {NS} width="0" height="-3" viewBox="0 0 0 0"/>"#
        )),
        (300.0, 150.0)
    );
}
