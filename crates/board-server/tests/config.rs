//! Every limit comes from the configuration file (change `sync-server`, design D8): the reader of
//! the file, its defaults and its refusals.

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
        owners = ["owner-1"]
        max_documents_per_owner = 4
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
            owners: vec!["owner-1".to_owned()],
            max_documents_per_owner: 4,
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
            owners: Vec::new(),
            max_documents_per_owner: 100,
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
