//! The core must give the same result in native Rust and in WASM (design D3). Sources of
//! difference are banned from the production code: clocks, random sources, hash iteration
//! order and the platform math library.

const SOURCES: &[(&str, &str)] = &[
    (
        "board-model/lib.rs",
        include_str!("../../board-model/src/lib.rs"),
    ),
    (
        "board-model/definitions.rs",
        include_str!("../../board-model/src/definitions.rs"),
    ),
    (
        "board-file/lib.rs",
        include_str!("../../board-file/src/lib.rs"),
    ),
    ("ids.rs", include_str!("../src/ids.rs")),
    ("placement.rs", include_str!("../src/placement.rs")),
    ("membership.rs", include_str!("../src/membership.rs")),
    ("geometry.rs", include_str!("../src/geometry.rs")),
    ("history.rs", include_str!("../src/history.rs")),
    ("editor.rs", include_str!("../src/editor.rs")),
    ("input.rs", include_str!("../src/input.rs")),
    ("delta.rs", include_str!("../src/delta.rs")),
    ("richtext.rs", include_str!("../src/richtext.rs")),
    ("resize.rs", include_str!("../src/resize.rs")),
    ("editor_edit.rs", include_str!("../src/editor_edit.rs")),
    ("editor_resize.rs", include_str!("../src/editor_resize.rs")),
];

const BANNED: &[&str] = &[
    "std::time",
    "SystemTime",
    "Instant::",
    "HashMap",
    "HashSet",
    "rand::",
    ".sin(",
    ".cos(",
    ".exp(",
    ".hypot(",
    ".atan2(",
    ".powf(",
    ".ln(",
];

/// Production code is what comes before the unit test module of each file.
fn production(source: &str) -> &str {
    source.split("#[cfg(test)]").next().unwrap_or(source)
}

#[test]
fn production_code_has_no_nondeterministic_source() {
    for (name, source) in SOURCES {
        let code = production(source);
        for banned in BANNED {
            assert!(!code.contains(banned), "{name} uses `{banned}`");
        }
    }
}
