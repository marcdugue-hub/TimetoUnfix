//! The server as a process (change `sync-server`, design D12): the binary started with a
//! temporary configuration and data directory, its standard output read line by line. Each test
//! names its requirement and scenario in its doc line.

mod common;

use std::io::{BufRead, BufReader};
use std::net::SocketAddr;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use common::*;
use serde_json::Value;

/// A running `board-server` process and the lines of its standard output.
struct Server {
    child: Child,
    addr: SocketAddr,
    lines: Arc<Mutex<Vec<String>>>,
}

impl Server {
    /// Starts the binary in `cwd` with a configuration file holding `listen` on a free port,
    /// `data_dir`, `trust_address_roles` (change `owner-auth`, design D10) and the `extra` lines,
    /// and waits for the address it listens on.
    fn start(cwd: &Path, data_dir: &Path, extra: &str) -> Server {
        let config_dir = fresh_dir("config");
        let config = config_dir.join("board-server.toml");
        std::fs::write(
            &config,
            format!(
                "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\ntrust_address_roles = true\n{extra}\n",
                data_dir.display().to_string()
            ),
        )
        .expect("the configuration is written");
        let mut child = Command::new(env!("CARGO_BIN_EXE_board-server"))
            .arg("--config")
            .arg(&config)
            .current_dir(cwd)
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .expect("the server starts");
        let stdout = child.stdout.take().expect("a standard output");
        let lines = Arc::new(Mutex::new(Vec::new()));
        let (found, address) = std::sync::mpsc::channel();
        {
            let lines = Arc::clone(&lines);
            std::thread::spawn(move || {
                for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                    if let Some(addr) = address_of(&line) {
                        let _ = found.send(addr);
                    }
                    lines.lock().expect("the lines").push(line);
                }
            });
        }
        let addr = address
            .recv_timeout(Duration::from_secs(30))
            .expect("the server says where it listens");
        Server { child, addr, lines }
    }

    /// The lines written so far.
    fn lines(&self) -> Vec<String> {
        self.lines.lock().expect("the lines").clone()
    }

    /// The lines written so far that parse as JSON objects of the event `event`.
    fn events(&self, event: &str) -> Vec<Value> {
        self.lines()
            .iter()
            .filter_map(|l| serde_json::from_str::<Value>(l).ok())
            .filter(|v| v["event"] == event)
            .collect()
    }

    /// Sends the signal TERM and waits for the process to exit; its status.
    fn stop(mut self) -> std::process::ExitStatus {
        let _ = Command::new("kill")
            .arg("-TERM")
            .arg(self.child.id().to_string())
            .status();
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            if let Some(status) = self.child.try_wait().expect("the status") {
                return status;
            }
            if Instant::now() > deadline {
                let _ = self.child.kill();
                panic!("the server did not stop on TERM");
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }
}

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

/// The address of a line that says where the server listens: the `start` event of the JSON log,
/// or the line of the spike.
fn address_of(line: &str) -> Option<SocketAddr> {
    if let Ok(value) = serde_json::from_str::<Value>(line)
        && value["event"] == "start"
    {
        return value["address"].as_str()?.parse().ok();
    }
    line.strip_prefix("board-server listening on ")?
        .parse()
        .ok()
}

/// Waits `seconds`.
async fn pause(seconds: f64) {
    tokio::time::sleep(Duration::from_secs_f64(seconds)).await;
}

/// Documents are stored in batches › Many patches give one write
#[tokio::test]
async fn batches_many_patches_give_one_write() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "snapshot_seconds = 1");
    let mut first = joined_with(server.addr, "a", "").await;
    for i in 0..10 {
        send_patch(&mut first, vec![put(&format!("s{i}"), 0.0)]).await;
    }
    for _ in 0..10 {
        recv_patch(&mut first).await;
    }
    pause(2.0).await;
    let snapshots: Vec<Value> = server
        .events("snapshot")
        .into_iter()
        .filter(|e| e["board"] == "a")
        .collect();
    assert_eq!(snapshots.len(), 1, "{:?}", server.lines());
    assert_eq!(snapshots[0]["seq"], 10);
}

/// Documents are stored in batches › A stopped server gives the document back after a restart
#[tokio::test]
async fn batches_a_stopped_server_gives_the_document_back_after_a_restart() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "");
    let mut first = joined_with(server.addr, "a", "").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    apply(&mut first, vec![put("s2", 200.0)]).await;
    assert!(server.stop().success(), "the server stops cleanly on TERM");
    let again = Server::start(&std::env::temp_dir(), &data, "");
    let (_, welcome) = welcomed(again.addr, "a", "").await;
    assert_eq!(welcome["seq"], 2);
    assert_eq!(
        document_of(&welcome).shapes,
        [post_it("s1", 0.0), post_it("s2", 200.0)]
    );
}

/// Documents are stored in batches › The stored content is compressed
#[tokio::test]
async fn batches_the_stored_content_is_compressed() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "");
    let mut first = joined_with(server.addr, "a", "").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    assert!(server.stop().success(), "the server stops cleanly on TERM");
    let db = rusqlite::Connection::open(data.join("board-server.sqlite")).expect("the database");
    let content: Vec<u8> = db
        .query_row(
            "SELECT content FROM documents WHERE name = 'a'",
            [],
            |row| row.get(0),
        )
        .expect("the stored document a");
    assert_eq!(&content[..4], [0x28, 0xb5, 0x2f, 0xfd], "a zstd frame");
    let text = zstd::decode_all(content.as_slice()).expect("a zstd frame");
    let document: board_model::Document =
        serde_json::from_slice(&text).expect("the JSON of a document");
    assert_eq!(document.pages[0].shapes, [post_it("s1", 0.0)]);
}

/// The participant leaves: its connection closes.
async fn leave(mut socket: Socket) {
    let _ = socket.close(None).await;
    drop(socket);
}

/// The document "name" as the database of `data` holds it, if any.
fn stored(data: &Path, name: &str) -> Option<board_model::Document> {
    let db = rusqlite::Connection::open(data.join("board-server.sqlite")).ok()?;
    let content: Vec<u8> = db
        .query_row(
            "SELECT content FROM documents WHERE name = ?1",
            [name],
            |row| row.get(0),
        )
        .ok()?;
    let text = zstd::decode_all(content.as_slice()).ok()?;
    serde_json::from_slice(&text).ok()
}

/// One room holds each open document › A stored document is loaded at the first join
#[tokio::test]
async fn room_a_stored_document_is_loaded_at_the_first_join() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "idle_unload_seconds = 1");
    let mut first = joined_with(server.addr, "a", "").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    leave(first).await;
    pause(2.5).await;
    assert!(
        stored(&data, "a").is_some(),
        "the document a is stored: {:?}",
        server.lines()
    );
    let (_, welcome) = welcomed(server.addr, "a", "").await;
    assert_eq!(welcome["seq"], 1);
    assert_eq!(document_of(&welcome).shapes, [post_it("s1", 0.0)]);
}

/// One room holds each open document › A participant who comes back within the delay finds the
/// room
#[tokio::test]
async fn room_a_participant_who_comes_back_within_the_delay_finds_the_room() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "idle_unload_seconds = 2");
    let mut first = joined_with(server.addr, "a", "").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    leave(first).await;
    pause(1.0).await;
    let (_, welcome) = welcomed(server.addr, "a", "").await;
    assert_eq!(document_of(&welcome).shapes, [post_it("s1", 0.0)]);
    let unloads: Vec<Value> = server
        .events("unload")
        .into_iter()
        .filter(|e| e["board"] == "a")
        .collect();
    assert!(unloads.is_empty(), "{:?}", server.lines());
}

/// One room holds each open document › An idle room is written and unloaded after the delay
#[tokio::test]
async fn room_an_idle_room_is_written_and_unloaded_after_the_delay() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "idle_unload_seconds = 1");
    let mut first = joined_with(server.addr, "a", "").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    leave(first).await;
    pause(2.0).await;
    let unloads: Vec<Value> = server
        .events("unload")
        .into_iter()
        .filter(|e| e["board"] == "a")
        .collect();
    assert_eq!(unloads.len(), 1, "{:?}", server.lines());
    let document = stored(&data, "a").expect("the document a is stored");
    assert_eq!(document.pages[0].shapes, [post_it("s1", 0.0)]);
}

/// The author seeds the database of `data` holds for document "name".
fn stored_seeds(data: &Path, name: &str) -> Vec<String> {
    let db = rusqlite::Connection::open(data.join("board-server.sqlite")).expect("the database");
    let seeds: String = db
        .query_row(
            "SELECT seeds FROM documents WHERE name = ?1",
            [name],
            |row| row.get(0),
        )
        .expect("the stored document");
    serde_json::from_str(&seeds).expect("a JSON list of seeds")
}

/// Author seeds stay unique across restarts › A seed given before a restart is kept with the
/// document
#[tokio::test]
async fn seeds_a_seed_given_before_a_restart_is_kept_with_the_document() {
    let data = fresh_dir("data");
    let server = Server::start(&std::env::temp_dir(), &data, "");
    let (mut first, welcome) = welcomed(server.addr, "a", "").await;
    let seed = welcome["seed"].as_str().expect("a seed").to_owned();
    apply(&mut first, vec![put("s1", 0.0)]).await;
    assert!(server.stop().success(), "the server stops cleanly on TERM");
    assert!(
        stored_seeds(&data, "a").contains(&seed),
        "{:?} does not hold {seed}",
        stored_seeds(&data, "a")
    );
    let again = Server::start(&std::env::temp_dir(), &data, "");
    let (_, second) = welcomed(again.addr, "a", "").await;
    assert_ne!(second["seed"], seed.as_str());
}

/// The server writes only in its data directory › The server runs from a read-only working
/// directory
#[cfg(unix)]
#[tokio::test]
async fn writes_the_server_runs_from_a_read_only_working_directory() {
    use std::os::unix::fs::PermissionsExt;
    let cwd = fresh_dir("cwd");
    std::fs::set_permissions(&cwd, std::fs::Permissions::from_mode(0o555))
        .expect("a read-only directory");
    let data = fresh_dir("data");
    let server = Server::start(&cwd, &data, "");
    let mut first = joined_with(server.addr, "a", "").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    assert!(server.stop().success(), "the server ran without error");
    assert!(data.join("board-server.sqlite").exists(), "the database");
    let left: Vec<_> = std::fs::read_dir(&cwd).expect("the directory").collect();
    assert!(left.is_empty(), "the working directory changed: {left:?}");
    std::fs::set_permissions(&cwd, std::fs::Permissions::from_mode(0o755)).expect("writable again");
}

/// Every limit comes from the configuration file › An unknown field stops the server
#[test]
fn limits_an_unknown_field_stops_the_server() {
    let dir = fresh_dir("config");
    let config = dir.join("board-server.toml");
    std::fs::write(
        &config,
        format!(
            "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\nmax_participant = 5\n",
            fresh_dir("data").display().to_string()
        ),
    )
    .expect("the configuration is written");
    let output = Command::new(env!("CARGO_BIN_EXE_board-server"))
        .arg("--config")
        .arg(&config)
        .output()
        .expect("the server runs");
    assert!(!output.status.success(), "the server started");
    let said = String::from_utf8_lossy(&output.stderr);
    assert!(said.contains("max_participant"), "{said}");
}

/// The lines of `server` of level `warn` and event `event`.
fn warnings(server: &Server, event: &str) -> Vec<Value> {
    server
        .events(event)
        .into_iter()
        .filter(|e| e["level"] == "warn")
        .collect()
}

/// The server logs JSON lines and answers a health check › Each log line is a JSON object
#[tokio::test]
async fn logs_each_log_line_is_a_json_object() {
    let server = Server::start(&std::env::temp_dir(), &fresh_dir("data"), "");
    let first = joined_with(server.addr, "a", "").await;
    leave(first).await;
    pause(0.5).await;
    let lines = server.lines();
    for line in &lines {
        let value: Value = serde_json::from_str(line).unwrap_or_else(|_| panic!("{line}"));
        assert!(value.is_object(), "{line}");
        for member in ["time", "level", "event"] {
            assert!(value.get(member).is_some(), "{member} in {line}");
        }
    }
    for event in ["start", "join", "leave"] {
        assert!(!server.events(event).is_empty(), "{event} in {lines:?}");
    }
}

/// The server logs JSON lines and answers a health check › A board near its participant limit is
/// logged
#[tokio::test]
async fn logs_a_board_near_its_participant_limit_is_logged() {
    let server = Server::start(
        &std::env::temp_dir(),
        &fresh_dir("data"),
        "max_participants_per_board = 5\nwarn_ratio = 0.8",
    );
    let mut participants = Vec::new();
    for _ in 0..3 {
        participants.push(joined_with(server.addr, "a", "").await);
    }
    pause(0.3).await;
    assert!(
        warnings(&server, "participants-high").is_empty(),
        "{:?}",
        server.lines()
    );
    participants.push(joined_with(server.addr, "a", "").await);
    pause(0.3).await;
    let high = warnings(&server, "participants-high");
    assert!(
        high.iter().any(|w| w["board"] == "a"),
        "{:?}",
        server.lines()
    );
}

/// The server logs JSON lines and answers a health check › Low free disk is logged at start
#[tokio::test]
async fn logs_low_free_disk_is_logged_at_start() {
    let server = Server::start(
        &std::env::temp_dir(),
        &fresh_dir("data"),
        "min_free_disk_gb = 1000000000",
    );
    pause(0.3).await;
    assert!(
        !warnings(&server, "disk-low").is_empty(),
        "{:?}",
        server.lines()
    );
}

/// The server logs JSON lines and answers a health check › The health check answers ok
#[tokio::test]
async fn logs_the_health_check_answers_ok() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let server = Server::start(&std::env::temp_dir(), &fresh_dir("data"), "");
    let mut stream = tokio::net::TcpStream::connect(server.addr)
        .await
        .expect("a connection");
    stream
        .write_all(b"GET /healthz HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
        .await
        .expect("the request is sent");
    let mut answer = String::new();
    tokio::time::timeout(WAIT, stream.read_to_string(&mut answer))
        .await
        .expect("an answer in time")
        .expect("an answer");
    assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
    assert!(answer.ends_with("\r\n\r\nok"), "{answer}");
}

/// Uploads stay within the quota of the document's owner and the free disk › An upload under the
/// minimum free disk is refused
#[tokio::test]
async fn uploads_stay_within_the_quota_of_the_documents_owner_and_the_free_disk_an_upload_under_the_minimum_free_disk_is_refused()
 {
    let server = Server::start(
        &std::env::temp_dir(),
        &fresh_dir("data"),
        "min_free_disk_gb = 1000000000",
    );
    let (_owner, welcome) = welcomed(server.addr, "a", "").await;
    let answer = upload(server.addr, "a", Some(&key_of(&welcome)), &png(&[1, 2])).await;
    assert_eq!(answer.status, 507);
    assert_eq!(answer.json()["code"], "disk-low");
    pause(0.3).await;
    let refused = warnings(&server, "upload-refused");
    assert!(
        refused.iter().any(|w| w["code"] == "disk-low"),
        "{:?}",
        server.lines()
    );
}

/// A server that collects every second, after a grace delay of `grace` seconds. Its versions
/// (change `document-versions`) expire at once, so that an image a deleted shape named is not kept
/// by the version its delete takes.
fn collecting(grace: u64) -> Server {
    Server::start(
        &std::env::temp_dir(),
        &fresh_dir("data"),
        &format!(
            "media_gc_seconds = 1\nmedia_grace_seconds = {grace}\nidle_unload_seconds = 0\nsnapshot_seconds = 1\nversion_retention_seconds = 0"
        ),
    )
}

/// An owner on `board` who uploaded a PNG: its socket and the id of the PNG.
async fn uploaded_png(addr: SocketAddr, board: &str, pixels: &[u8]) -> (Socket, String) {
    let (owner, welcome) = welcomed(addr, board, "").await;
    let answer = upload(addr, board, Some(&key_of(&welcome)), &png(pixels)).await;
    assert_eq!(answer.status, 201);
    (
        owner,
        answer.json()["id"].as_str().expect("an id").to_owned(),
    )
}

/// Unused images are collected › An image no document names is collected
#[tokio::test]
async fn unused_images_are_collected_an_image_no_document_names_is_collected() {
    let server = collecting(0);
    let (_owner, id) = uploaded_png(server.addr, "a", &[1, 1, 1]).await;
    pause(3.0).await;
    assert_eq!(media_status(server.addr, &id).await, 404);
    assert!(
        server
            .events("media-collected")
            .iter()
            .any(|e| e["id"] == id.as_str()),
        "{:?}",
        server.lines()
    );
}

/// Unused images are collected › An image a stored document names is kept
#[tokio::test]
async fn unused_images_are_collected_an_image_a_stored_document_names_is_kept() {
    let server = collecting(0);
    let (mut owner, id) = uploaded_png(server.addr, "a", &[2, 2, 2]).await;
    apply(
        &mut owner,
        vec![put_on(&first_page(), image("i1", 0.0, &id))],
    )
    .await;
    leave(owner).await;
    pause(3.0).await;
    assert!(
        !server.events("unload").is_empty(),
        "the room is unloaded: {:?}",
        server.lines()
    );
    assert_eq!(media_status(server.addr, &id).await, 200);
}

/// Unused images are collected › An image named by a board in memory is kept
#[tokio::test]
async fn unused_images_are_collected_an_image_named_by_a_board_in_memory_is_kept() {
    let server = collecting(0);
    let (mut owner, id) = uploaded_png(server.addr, "a", &[3, 3, 3]).await;
    apply(
        &mut owner,
        vec![put_on(&first_page(), image("i1", 0.0, &id))],
    )
    .await;
    pause(3.0).await;
    assert_eq!(media_status(server.addr, &id).await, 200);
    drop(owner);
}

/// Unused images are collected › An image deleted from its board is collected after the delay
#[tokio::test]
async fn unused_images_are_collected_an_image_deleted_from_its_board_is_collected_after_the_delay()
{
    let server = collecting(2);
    let (mut owner, id) = uploaded_png(server.addr, "a", &[4, 4, 4]).await;
    apply(
        &mut owner,
        vec![put_on(&first_page(), image("i1", 0.0, &id))],
    )
    .await;
    pause(1.5).await;
    apply(
        &mut owner,
        vec![board_model::PatchOp::Delete {
            page: first_page(),
            id: board_model::ShapeId::new("i1"),
        }],
    )
    .await;
    pause(1.0).await;
    assert_eq!(media_status(server.addr, &id).await, 200);
    pause(3.0).await;
    assert_eq!(media_status(server.addr, &id).await, 404);
    drop(owner);
}

/// The configuration text of a server that does not trust addresses (change `guest-links`), on
/// a free port and the data directory `data_dir`, written to a file: its path and its text.
fn untrusted_config(data_dir: &Path) -> (std::path::PathBuf, String) {
    let text = format!(
        "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\n",
        data_dir.display().to_string()
    );
    let path = fresh_dir("config").join("board-server.toml");
    std::fs::write(&path, &text).expect("the configuration is written");
    (path, text)
}

/// `board-server link --config <config> <args>`: its status, standard output and error.
fn link_command(config: &Path, args: &[&str]) -> std::process::Output {
    Command::new(env!("CARGO_BIN_EXE_board-server"))
        .arg("link")
        .arg("--config")
        .arg(config)
        .args(args)
        .output()
        .expect("the command runs")
}

/// An operator makes a link from the command line › The operator's link opens the guest role
#[tokio::test]
async fn an_operator_makes_a_link_from_the_command_line_the_operators_link_opens_the_guest_role() {
    let data = fresh_dir("data");
    let (config, text) = untrusted_config(&data);
    let first = link_command(&config, &["one", "guest"]);
    assert_eq!(
        first.status.code(),
        Some(0),
        "{}",
        String::from_utf8_lossy(&first.stderr)
    );
    let token = String::from_utf8_lossy(&first.stdout).trim().to_owned();
    assert_eq!(token.len(), 43, "a token of 43 characters: {token:?}");
    let again = link_command(&config, &["one", "guest"]);
    assert_eq!(again.status.code(), Some(0));
    assert_eq!(String::from_utf8_lossy(&again.stdout).trim(), token);
    let server = common::process::Process::start(&text);
    let (_guest, welcome) = welcomed(server.addr, "one", &format!("link={token}&name=load")).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    assert_eq!(document_of(&welcome).pages.len(), 1, "{welcome}");
}

/// An operator makes a link from the command line › An unknown kind of link is refused
#[tokio::test]
async fn an_operator_makes_a_link_from_the_command_line_an_unknown_kind_of_link_is_refused() {
    let (config, _) = untrusted_config(&fresh_dir("data"));
    let output = link_command(&config, &["one", "owner"]);
    assert_eq!(output.status.code(), Some(2));
    assert!(
        String::from_utf8_lossy(&output.stderr).contains("usage"),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    assert!(
        output.stdout.is_empty(),
        "{}",
        String::from_utf8_lossy(&output.stdout)
    );
}
