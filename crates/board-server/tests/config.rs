//! Every limit comes from the configuration file (change `sync-server`, design D8): the reader of
//! the file, its defaults and its refusals.

mod common;

use board_server::Config;

#[test]
fn a_file_with_every_field_sets_every_limit() {
    let config = Config::parse(
        r#"
        listen = "0.0.0.0:9000"
        max_message_bytes = 1024
        max_participants_per_board = 2
        max_boards = 3
        queue_per_participant = 16
        max_shapes_per_document = 5
        data_dir = "/data"
        snapshot_seconds = 2
        idle_unload_seconds = 7
        web_root = "/srv/web"
        max_messages_per_second = 9
        min_free_disk_gb = 3
        warn_ratio = 0.5
        "#,
    )
    .expect("a valid file");
    assert_eq!(
        config,
        Config {
            listen: "0.0.0.0:9000".to_owned(),
            max_message_bytes: 1024,
            max_participants_per_board: 2,
            max_boards: 3,
            queue_per_participant: 16,
            max_shapes_per_document: 5,
            data_dir: "/data".to_owned(),
            snapshot_seconds: 2,
            idle_unload_seconds: 7,
            web_root: Some("/srv/web".to_owned()),
            max_messages_per_second: 9,
            min_free_disk_gb: 3,
            warn_ratio: 0.5,
            ..Config::default()
        }
    );
}

#[test]
fn an_empty_file_gives_the_defaults() {
    assert_eq!(
        Config::parse("").expect("an empty file"),
        Config {
            listen: "127.0.0.1:7171".to_owned(),
            max_message_bytes: 262_144,
            max_participants_per_board: 20,
            max_boards: 100,
            queue_per_participant: 1024,
            max_shapes_per_document: 10_000,
            data_dir: "data".to_owned(),
            snapshot_seconds: 5,
            idle_unload_seconds: 30,
            web_root: None,
            max_messages_per_second: 50,
            min_free_disk_gb: 10,
            warn_ratio: 0.8,
            ..Config::default()
        }
    );
}

#[test]
fn the_example_file_holds_the_defaults() {
    let example = include_str!("../board-server.example.toml");
    assert_eq!(
        Config::parse(example).expect("the example file"),
        Config::parse("").expect("an empty file")
    );
}

#[test]
fn an_unknown_field_is_refused() {
    let error = Config::parse("max_shapes = 10").expect_err("an unknown field");
    assert!(error.contains("max_shapes"), "{error}");
}

/// `online-images`: the image limits take their defaults. Compared through `parse`, so that the
/// test reads the fields by their names in the file.
#[test]
fn every_limit_comes_from_the_configuration_file_the_image_limits_take_their_defaults() {
    let set = Config::parse(
        "admin_quota_bytes = 5000000000\n\
         owner_quota_bytes = 1000000000\n\
         media_gc_seconds = 3600\n\
         media_grace_seconds = 86400\n",
    )
    .expect("the image limits are fields of the file");
    assert_eq!(set, Config::parse("").expect("an empty file"));
    let changed = Config::parse("admin_quota_bytes = 1000").expect("a quota");
    assert_ne!(changed, set, "the admin quota is read from the file");
}

#[test]
fn a_misspelt_image_limit_is_refused() {
    let error = Config::parse("admin_quota_byte = 10").expect_err("an unknown field");
    assert!(error.contains("admin_quota_byte"), "{error}");
}

/// The message of the binary started with a configuration file of `listen`, a fresh data
/// directory and the `extra` lines, which must refuse it.
fn refused_by_the_binary(extra: &str) -> String {
    refused_by_the_binary_in(&common::fresh_dir("config"), extra)
}

/// `refused_by_the_binary` with the configuration file in `dir` and the data directory
/// `<dir>/data`.
fn refused_by_the_binary_in(dir: &std::path::Path, extra: &str) -> String {
    let config = dir.join("board-server.toml");
    std::fs::write(
        &config,
        format!(
            "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\n{extra}\n",
            dir.join("data").display().to_string()
        ),
    )
    .expect("the configuration is written");
    let mut child = std::process::Command::new(env!("CARGO_BIN_EXE_board-server"))
        .arg("--config")
        .arg(&config)
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .expect("the server runs");
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(10);
    let status = loop {
        if let Some(status) = child.try_wait().expect("the status") {
            break status;
        }
        if std::time::Instant::now() > deadline {
            let _ = child.kill();
            let _ = child.wait();
            panic!("the server started with the file");
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
    };
    let mut said = String::new();
    std::io::Read::read_to_string(&mut child.stderr.take().expect("stderr"), &mut said)
        .expect("the message");
    assert!(!status.success(), "the server started: {said}");
    said
}

/// Every limit comes from the configuration file › The sign-in fields take their defaults
#[test]
fn every_limit_comes_from_the_configuration_file_the_sign_in_fields_take_their_defaults() {
    let set = Config::parse(
        "session_seconds = 2592000\n\
         max_pending_sign_ins = 1000\n\
         trust_address_roles = false\n\
         owners = []\n\
         [providers]\n",
    )
    .expect("the sign-in fields are fields of the file");
    assert_eq!(set, Config::parse("").expect("an empty file"));
    let changed = Config::parse("session_seconds = 60").expect("a lifetime");
    assert_ne!(changed, set, "the session lifetime is read from the file");
    // Change `privacy-reauth-retention`, design D1: read through the `Debug` text, so that the
    // test compiles before the fields exist.
    let text = format!("{:?}", Config::parse("").expect("an empty file"));
    for field in ["reauth_seconds: 300", "log_retention_days: None"] {
        assert!(text.contains(field), "{field} missing in {text}");
    }
}

/// Every limit comes from the configuration file › The re-authentication delay and the log
/// retention are read
#[test]
fn every_limit_comes_from_the_configuration_file_the_re_authentication_delay_and_the_log_retention_are_read()
 {
    let parsed = Config::parse("reauth_seconds = 60\nlog_retention_days = 14\n");
    assert!(parsed.is_ok(), "{parsed:?}");
    let text = format!("{:?}", parsed.unwrap());
    for field in ["reauth_seconds: 60", "log_retention_days: Some(14)"] {
        assert!(text.contains(field), "{field} missing in {text}");
    }
}

/// Every limit comes from the configuration file › A whitelist entry takes the quota of its kind
#[test]
fn every_limit_comes_from_the_configuration_file_a_whitelist_entry_takes_the_quota_of_its_kind() {
    let config = Config::parse(
        r#"
        [[owners]]
        email = "admin@example.test"
        admin = true

        [[owners]]
        email = "owner@example.test"

        [[owners]]
        email = "big@example.test"
        quota_bytes = 2000000000
        "#,
    )
    .expect("a whitelist of three entries");
    assert_eq!(
        config.entry_quotas(),
        vec![5_000_000_000, 1_000_000_000, 2_000_000_000]
    );
}

/// Every limit comes from the configuration file › Two admin entries stop the server
#[test]
fn every_limit_comes_from_the_configuration_file_two_admin_entries_stop_the_server() {
    let said = refused_by_the_binary(
        "[[owners]]\nemail = \"a@example.test\"\nadmin = true\n\
         [[owners]]\nemail = \"b@example.test\"\nadmin = true\n",
    );
    assert!(said.contains("admin"), "{said}");
    assert!(said.contains("two admin entries"), "{said}");
}

/// Every limit comes from the configuration file › An issuer without https stops the server
#[test]
fn every_limit_comes_from_the_configuration_file_an_issuer_without_https_stops_the_server() {
    let said = refused_by_the_binary(
        "public_url = \"https://board.example.test\"\n\
         [providers.google]\nissuer = \"http://accounts.example.test\"\n\
         client_id = \"client\"\nclient_secret = \"secret\"\n",
    );
    assert!(said.contains("issuer"), "{said}");
    assert!(said.contains("issuer must use https"), "{said}");
}

/// Every limit comes from the configuration file › A limit of documents per owner stops the server
#[test]
fn every_limit_comes_from_the_configuration_file_a_limit_of_documents_per_owner_stops_the_server() {
    let error = Config::parse("max_documents_per_owner = 100")
        .expect_err("no limit on the number of documents of an owner");
    assert!(error.contains("max_documents_per_owner"), "{error}");
}

/// Every limit comes from the configuration file (the checks of the whitelist and the providers
/// that the requirement lists without a scenario of their own): an address without `@`, the same
/// address twice after normalisation, a provider without a public address.
#[test]
fn every_limit_comes_from_the_configuration_file_a_bad_whitelist_or_provider_is_refused() {
    let error = Config::parse("[[owners]]\nemail = \"nobody\"\n").expect_err("no @");
    assert!(error.contains("owners") && error.contains('@'), "{error}");
    let error = Config::parse(
        "[[owners]]\nemail = \"Owner@example.test\"\n[[owners]]\nemail = \" owner@EXAMPLE.test \"\n",
    )
    .expect_err("the same address twice");
    assert!(
        error.contains("owners") && error.contains("twice"),
        "{error}"
    );
    let error = Config::parse(
        "[providers.google]\nissuer = \"https://accounts.example.test\"\n\
         client_id = \"client\"\nclient_secret = \"secret\"\n",
    )
    .expect_err("a provider without public_url");
    assert!(error.contains("public_url"), "{error}");
}

/// Every limit comes from the configuration file › Trusting addresses on a public address stops the server
#[test]
fn every_limit_comes_from_the_configuration_file_trusting_addresses_on_a_public_address_stops_the_server()
 {
    let error = Config::parse("trust_address_roles = true\nlisten = \"0.0.0.0:7171\"\n")
        .expect_err("trusted addresses on every interface");
    assert!(error.contains("trust_address_roles"), "{error}");
    assert!(error.contains("loopback"), "{error}");
}

/// Every limit comes from the configuration file › Trusting addresses on a loopback address is accepted
#[test]
fn every_limit_comes_from_the_configuration_file_trusting_addresses_on_a_loopback_address_is_accepted()
 {
    for listen in ["127.0.0.1:7171", "[::1]:7171", "localhost:7171"] {
        let config = Config::parse(&format!(
            "trust_address_roles = true\nlisten = {listen:?}\n"
        ))
        .expect("trusted addresses on a loopback address");
        assert!(config.trust_address_roles);
    }
}

/// Configuration › trash_seconds and max_title_chars have defaults and are read
#[test]
fn configuration_trash_seconds_and_max_title_chars_have_defaults_and_are_read() {
    let empty = Config::parse("").expect("an empty file");
    assert_eq!(
        (empty.trash_seconds, empty.max_title_chars),
        (2_592_000, 200)
    );
    let set = Config::parse("trash_seconds = 1\nmax_title_chars = 12\n").expect("both fields");
    assert_eq!((set.trash_seconds, set.max_title_chars), (1, 12));
}

/// Configuration › max_import_bytes has a default and is read
#[test]
fn configuration_max_import_bytes_has_a_default_and_is_read() {
    let empty = Config::parse("").expect("an empty file");
    assert_eq!(
        (
            empty.max_import_bytes,
            empty.max_import_entries,
            empty.max_import_unpacked_bytes
        ),
        (104_857_600, 10_000, 268_435_456)
    );
    let set = Config::parse(
        "max_import_bytes = 20000\nmax_import_entries = 50\nmax_import_unpacked_bytes = 1000000\n",
    )
    .expect("the three fields");
    assert_eq!(
        (
            set.max_import_bytes,
            set.max_import_entries,
            set.max_import_unpacked_bytes
        ),
        (20_000, 50, 1_000_000)
    );
}

/// The presence limits come from the configuration file › The presence limits take their defaults
#[tokio::test]
async fn the_presence_limits_come_from_the_configuration_file_the_presence_limits_take_their_defaults()
 {
    let empty = Config::parse("").expect("an empty file");
    assert_eq!(
        (empty.cursor_interval_ms, empty.selection_hold_seconds),
        (50, 60)
    );
    let set = Config::parse("cursor_interval_ms = 1000\nselection_hold_seconds = 1\n")
        .expect("both fields");
    assert_eq!(
        (set.cursor_interval_ms, set.selection_hold_seconds),
        (1000, 1)
    );
    let addr = common::start(common::config()).await;
    let (_socket, welcome) = common::welcomed(addr, "a", "").await;
    assert_eq!(welcome["cursorMs"], 50, "{welcome}");
}

/// Every limit comes from the configuration file › The version fields take their defaults
#[test]
fn every_limit_comes_from_the_configuration_file_the_version_fields_take_their_defaults() {
    let text = format!("{:?}", Config::parse("").expect("an empty file"));
    for field in [
        "version_interval_seconds: 86400",
        "version_retention_seconds: 604800",
        "max_versions_per_document: 20",
        "max_version_requests_per_minute: 30",
    ] {
        assert!(text.contains(field), "{field} missing in {text}");
    }
}

/// Every limit comes from the configuration file › The version fields are read
#[test]
fn every_limit_comes_from_the_configuration_file_the_version_fields_are_read() {
    let parsed = Config::parse(
        "version_interval_seconds = 60\nversion_retention_seconds = 120\n\
         max_versions_per_document = 3\nmax_version_requests_per_minute = 5\n",
    );
    assert!(parsed.is_ok(), "{parsed:?}");
    let text = format!("{:?}", parsed.unwrap());
    for field in [
        "version_interval_seconds: 60",
        "version_retention_seconds: 120",
        "max_versions_per_document: 3",
        "max_version_requests_per_minute: 5",
    ] {
        assert!(text.contains(field), "{field} missing in {text}");
    }
}

/// The server gives the facts of the privacy page from its configuration › The privacy fields
/// take their defaults
#[test]
fn the_server_gives_the_facts_of_the_privacy_page_from_its_configuration_the_privacy_fields_take_their_defaults()
 {
    let text = format!("{:?}", Config::parse("").expect("an empty file"));
    for field in ["privacy_contact: None", "privacy_country: None"] {
        assert!(text.contains(field), "{field} missing in {text}");
    }
    let parsed =
        Config::parse("privacy_country = \"ca\"\nprivacy_contact = \"  privacy@example.test \"\n");
    assert!(parsed.is_ok(), "{parsed:?}");
    let text = format!("{:?}", parsed.unwrap());
    for field in [
        "privacy_contact: Some(\"privacy@example.test\")",
        "privacy_country: Some(\"CA\")",
    ] {
        assert!(text.contains(field), "{field} missing in {text}");
    }
}

/// The server gives the facts of the privacy page from its configuration › A country that is not
/// two letters is refused
#[test]
fn the_server_gives_the_facts_of_the_privacy_page_from_its_configuration_a_country_that_is_not_two_letters_is_refused()
 {
    for country in ["Canada", "C1", "c"] {
        let error = Config::parse(&format!("privacy_country = \"{country}\"\n"))
            .expect_err("a country that is not two letters");
        assert!(error.contains("privacy_country"), "{error}");
        // Refused by its check, not as an unknown field.
        assert!(error.contains("two letters"), "{error}");
    }
}

/// An owner runs one import at a time › A limit of zero running imports is refused
#[test]
fn an_owner_runs_one_import_at_a_time_a_limit_of_zero_running_imports_is_refused() {
    let error = Config::parse("max_running_imports_per_owner = 0\n")
        .expect_err("a limit of zero running imports");
    assert!(error.contains("max_running_imports_per_owner"), "{error}");
    assert_eq!(
        Config::parse("max_running_imports_per_owner = 3\n")
            .expect("a limit of three")
            .max_running_imports_per_owner,
        3
    );
}

/// Every limit comes from the configuration file › A re-authentication delay of zero is refused
#[test]
fn every_limit_comes_from_the_configuration_file_a_re_authentication_delay_of_zero_is_refused() {
    let error =
        Config::parse("reauth_seconds = 0\n").expect_err("a re-authentication delay of zero");
    assert!(error.contains("reauth_seconds"), "{error}");
}

/// Every limit comes from the configuration file › A log retention of zero days is refused
#[test]
fn every_limit_comes_from_the_configuration_file_a_log_retention_of_zero_days_is_refused() {
    let error =
        Config::parse("log_retention_days = 0\n").expect_err("a log retention of zero days");
    assert!(error.contains("log_retention_days"), "{error}");
}

/// The theme comes from the configuration › The theme fields take their defaults
#[test]
fn the_theme_comes_from_the_configuration_the_theme_fields_take_their_defaults() {
    let config = Config::parse("").expect("an empty file");
    assert_eq!(config.theme_dir, None);
    assert_eq!(config.max_theme_file_bytes, 1_048_576);
    assert_eq!(config.max_theme_bytes, 5_242_880);
}

/// The theme comes from the configuration › The theme fields are read
#[test]
fn the_theme_comes_from_the_configuration_the_theme_fields_are_read() {
    let config = Config::parse(
        "theme_dir = \"/data/theme\"\nmax_theme_file_bytes = 2000\nmax_theme_bytes = 9000\n",
    )
    .expect("the theme fields are fields of the file");
    assert_eq!(config.theme_dir.as_deref(), Some("/data/theme"));
    assert_eq!(config.max_theme_file_bytes, 2000);
    assert_eq!(config.max_theme_bytes, 9000);
}

/// The theme comes from the configuration › A theme directory over the data directory stops the
/// server
#[test]
fn the_theme_comes_from_the_configuration_a_theme_directory_over_the_data_directory_stops_the_server()
 {
    // `refused_by_the_binary` puts the data directory at `<fresh>/data`: the theme directory is
    // given as that directory itself, then as its parent, each through a path that names it.
    for theme in ["data", "."] {
        let dir = common::fresh_dir("config");
        let data = dir.join("data");
        std::fs::create_dir_all(&data).expect("the data directory");
        let theme_dir = dir.join(theme).display().to_string();
        let said = refused_by_the_binary_in(&dir, &format!("theme_dir = {theme_dir:?}"));
        assert!(said.contains("theme_dir"), "{theme}: {said}");
    }
}

/// The theme comes from the configuration › A theme cap of zero stops the server
#[test]
fn the_theme_comes_from_the_configuration_a_theme_cap_of_zero_stops_the_server() {
    for field in ["max_theme_file_bytes", "max_theme_bytes"] {
        let said = refused_by_the_binary(&format!("{field} = 0"));
        assert!(said.contains(field), "{field}: {said}");
    }
}

mod the_catalogue_comes_from_the_configuration {
    use super::*;

    /// The catalogue comes from the configuration › The catalogue fields take their defaults
    #[test]
    fn the_catalogue_fields_take_their_defaults() {
        let config = Config::parse("").expect("an empty file");
        assert_eq!(config.templates_dir, None);
        assert_eq!(config.max_template_bytes, 5_242_880);
        assert_eq!(config.max_templates, 100);
        assert_eq!(config.max_catalogue_bytes, 52_428_800);
    }

    /// The catalogue comes from the configuration › The catalogue fields are read
    #[test]
    fn the_catalogue_fields_are_read() {
        let parsed = Config::parse(
            "templates_dir = \"/srv/templates\"\nmax_template_bytes = 2000\n\
             max_templates = 3\nmax_catalogue_bytes = 9000\n",
        );
        assert!(parsed.is_ok(), "{parsed:?}");
        let config = parsed.unwrap();
        assert_eq!(config.templates_dir.as_deref(), Some("/srv/templates"));
        assert_eq!(config.max_template_bytes, 2000);
        assert_eq!(config.max_templates, 3);
        assert_eq!(config.max_catalogue_bytes, 9000);
    }
}

mod the_server_refuses_an_unsafe_catalogue_configuration {
    use super::*;

    /// The server refuses an unsafe catalogue configuration › A catalogue cap of zero stops the
    /// server
    #[test]
    fn a_catalogue_cap_of_zero_stops_the_server() {
        for field in ["max_template_bytes", "max_templates", "max_catalogue_bytes"] {
            let said = refused_by_the_binary(&format!("{field} = 0"));
            assert!(said.contains(field), "{field}: {said}");
        }
    }

    /// The server refuses an unsafe catalogue configuration › A templates directory in the data
    /// directory stops the server
    #[test]
    fn a_templates_directory_in_the_data_directory_stops_the_server() {
        // `refused_by_the_binary_in` puts the data directory at `<fresh>/data`: the templates
        // directory is that directory, then its parent, then a folder inside it.
        for templates in ["data", ".", "data/templates"] {
            let dir = common::fresh_dir("config");
            std::fs::create_dir_all(dir.join("data/templates")).expect("the folders");
            let templates_dir = dir.join(templates).display().to_string();
            let said =
                refused_by_the_binary_in(&dir, &format!("templates_dir = {templates_dir:?}"));
            assert!(said.contains("templates_dir"), "{templates}: {said}");
        }
    }

    /// The server refuses an unsafe catalogue configuration › A templates directory in the web
    /// root stops the server
    #[test]
    fn a_templates_directory_in_the_web_root_stops_the_server() {
        for templates in ["web", "web/templates"] {
            let dir = common::fresh_dir("config");
            std::fs::create_dir_all(dir.join("web/templates")).expect("the folders");
            std::fs::write(dir.join("web/index.html"), "<!doctype html>").expect("the page");
            let web_root = dir.join("web").display().to_string();
            let templates_dir = dir.join(templates).display().to_string();
            let said = refused_by_the_binary_in(
                &dir,
                &format!("web_root = {web_root:?}\ntemplates_dir = {templates_dir:?}"),
            );
            assert!(said.contains("templates_dir"), "{templates}: {said}");
        }
    }
}

mod personal_templates_take_their_caps_from_the_configuration {
    use super::*;

    /// Personal templates take their caps from the configuration › The personal template fields
    /// take their defaults
    #[test]
    fn the_personal_template_fields_take_their_defaults() {
        let config = Config::parse("").expect("an empty file");
        assert_eq!(config.max_personal_templates, 100);
        assert_eq!(config.max_personal_template_bytes, 5_242_880);
    }

    /// Personal templates take their caps from the configuration › The personal template fields
    /// are read
    #[test]
    fn the_personal_template_fields_are_read() {
        let parsed =
            Config::parse("max_personal_templates = 3\nmax_personal_template_bytes = 20000\n");
        assert!(parsed.is_ok(), "{parsed:?}");
        let config = parsed.unwrap();
        assert_eq!(config.max_personal_templates, 3);
        assert_eq!(config.max_personal_template_bytes, 20_000);
    }

    /// Personal templates take their caps from the configuration › A personal template cap of
    /// zero stops the server
    #[test]
    fn a_personal_template_cap_of_zero_stops_the_server() {
        for field in ["max_personal_templates", "max_personal_template_bytes"] {
            let said = refused_by_the_binary(&format!("{field} = 0"));
            // Refused for its value, not as an unknown field.
            assert!(
                said.contains(&format!("{field}: at least 1")),
                "{field}: {said}"
            );
        }
    }
}

mod the_folders_of_an_owner_are_capped_by_the_configuration {
    use super::*;

    /// The folders of an owner are capped by the configuration › The folder cap takes its default
    #[test]
    fn the_folder_cap_takes_its_default() {
        let config = Config::parse("").expect("an empty file");
        assert_eq!(config.max_folders_per_owner, 100);
    }

    /// The folders of an owner are capped by the configuration › A folder cap of zero is refused
    #[test]
    fn a_folder_cap_of_zero_is_refused() {
        let said = refused_by_the_binary("max_folders_per_owner = 0");
        // Refused for its value, not as an unknown field.
        assert!(said.contains("max_folders_per_owner: at least 1"), "{said}");
    }
}

mod the_size_of_a_preview_is_capped_by_the_configuration {
    use super::*;

    /// The size of a preview is capped by the configuration › The preview cap takes its default
    #[test]
    fn the_preview_cap_takes_its_default() {
        let config = Config::parse("").expect("an empty file");
        assert_eq!(config.max_thumbnail_bytes, 262_144);
    }

    /// The size of a preview is capped by the configuration › A preview cap of zero is refused
    #[test]
    fn a_preview_cap_of_zero_is_refused() {
        let said = refused_by_the_binary("max_thumbnail_bytes = 0");
        // Refused for its value, not as an unknown field.
        assert!(said.contains("max_thumbnail_bytes: at least 1"), "{said}");
    }
}
