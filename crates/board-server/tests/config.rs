//! The server's limits come from its configuration file (collab-spike, design D7): the reader of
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
            max_participants_per_board: 50,
            max_boards: 100,
            queue_per_participant: 1024,
            max_shapes_per_document: 10_000,
            data_dir: "data".to_owned(),
            snapshot_seconds: 5,
            idle_unload_seconds: 30,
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
