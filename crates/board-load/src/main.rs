//! `board-load`: simulates participants moving shapes on one board of `board-server`
//! (collab-spike, design D9).
//!
//! Each participant joins, creates one post-it record, then sends a patch (change `sync-server`,
//! design D2) that puts it at a new position `rate` times a second, carrying the time it decided to
//! send (microseconds since the start of the run) in the `base` of the patch, which the server
//! sends back as written (the `base` is informative only). All participants share one process and one clock, so the fan-out
//! latency (decision to send, to receipt by every other participant) is exact. `--delay-ms d`
//! simulates a network delay of `d` each way: every send leaves `d` after its decision, and every
//! receipt is counted `d` after it arrives.

use std::sync::Arc;
use std::time::{Duration, Instant};

use board_load::{rate, summarize};
use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::sync::{Mutex, mpsc};
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::Message;

const USAGE: &str = "usage: board-load --url <ws://host:port/board/name> [--clients 20] [--rate 20] [--duration 180] [--delay-ms 0]";

struct Options {
    url: String,
    clients: usize,
    rate: f64,
    duration: f64,
    delay_ms: u64,
}

fn options() -> Result<Options, String> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let mut options = Options {
        url: String::new(),
        clients: 20,
        rate: 20.0,
        duration: 180.0,
        delay_ms: 0,
    };
    let mut i = 0;
    while i < args.len() {
        let value = args.get(i + 1).ok_or(USAGE)?;
        let flag = &args[i];
        let bad = || format!("{flag}: not a number\n{USAGE}");
        match flag.as_str() {
            "--url" => options.url = value.clone(),
            "--clients" => options.clients = value.parse().map_err(|_| bad())?,
            "--rate" => options.rate = value.parse().map_err(|_| bad())?,
            "--duration" => options.duration = value.parse().map_err(|_| bad())?,
            "--delay-ms" => options.delay_ms = value.parse().map_err(|_| bad())?,
            _ => return Err(USAGE.to_owned()),
        }
        i += 2;
    }
    if options.url.is_empty() || options.clients == 0 || options.rate <= 0.0 {
        return Err(USAGE.to_owned());
    }
    Ok(options)
}

/// What one participant counted.
#[derive(Default)]
struct Counts {
    sent: u64,
    sent_bytes: u64,
    largest_sent: usize,
    received: u64,
    received_bytes: u64,
    largest_received: usize,
    latencies: Vec<f64>,
    disconnected: bool,
}

/// A post-it record as the page writes it, at `x`, with the time of the decision to send.
fn record(id: &str, x: f64) -> Value {
    json!({
        "id": id,
        "kind": "postIt",
        "x": x,
        "y": 200.0,
        "w": 200.0,
        "h": 200.0,
        "text": "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Plan the next increment\"}]}]}",
        "fill": "#fff59d",
        "textFit": true,
    })
}

async fn participant(options: Arc<Options>, start: Instant, counts: Arc<Mutex<Vec<Counts>>>) {
    let mut mine = Counts::default();
    let Ok((socket, _)) = connect_async(options.url.as_str()).await else {
        mine.disconnected = true;
        counts.lock().await.push(mine);
        return;
    };
    let (mut write, mut read) = socket.split();
    // The welcome gives the participant id, which prefixes the id of its post-it.
    let me = loop {
        match read.next().await {
            Some(Ok(Message::Text(text))) => {
                let message: Value = serde_json::from_str(&text).unwrap_or_default();
                if message["t"] == "welcome" {
                    break message["participant"].as_str().unwrap_or("p0").to_owned();
                }
            }
            Some(Ok(_)) => {}
            _ => {
                mine.disconnected = true;
                counts.lock().await.push(mine);
                return;
            }
        }
    };
    let id = format!("{me}.postIt-0");
    let delay = Duration::from_millis(options.delay_ms);
    let end = start + Duration::from_secs_f64(options.duration);

    // The writer sends each frame `delay` after its decision, in order.
    let (queue, mut frames) = mpsc::unbounded_channel::<(Instant, String)>();
    let writer = tokio::spawn(async move {
        let (mut sent, mut bytes, mut largest) = (0u64, 0u64, 0usize);
        while let Some((at, text)) = frames.recv().await {
            tokio::time::sleep_until((at + delay).into()).await;
            bytes += text.len() as u64;
            largest = largest.max(text.len());
            sent += 1;
            if write.send(Message::text(text)).await.is_err() {
                return (sent, bytes, largest, true);
            }
        }
        (sent, bytes, largest, false)
    });

    let period = Duration::from_secs_f64(1.0 / options.rate);
    let ticker = {
        let id = id.clone();
        tokio::spawn(async move {
            let mut ticks = tokio::time::interval_at(start.into(), period);
            let mut step = 0u64;
            loop {
                let now = ticks.tick().await.into_std();
                if now >= end {
                    break;
                }
                let x = 100.0 + (step % 400) as f64;
                step += 1;
                let shape = record(&id, x);
                let sent = now.duration_since(start).as_micros() as u64;
                let text = json!({
                    "t": "patch",
                    "patch": {
                        "v": 1,
                        "base": sent,
                        "ops": [{ "op": "put", "page": "page-0", "shape": shape }],
                    },
                })
                .to_string();
                if queue.send((now, text)).is_err() {
                    break;
                }
            }
        })
    };

    // The reader counts what arrives until the end of the run, plus the delay of the last sends.
    let stop = end + delay * 2 + Duration::from_millis(500);
    loop {
        let next = tokio::time::timeout_at(stop.into(), read.next()).await;
        let Ok(next) = next else { break };
        match next {
            Some(Ok(Message::Text(text))) => {
                let arrived = Instant::now() + delay;
                mine.received += 1;
                mine.received_bytes += text.len() as u64;
                mine.largest_received = mine.largest_received.max(text.len());
                let message: Value = serde_json::from_str(&text).unwrap_or_default();
                if message["t"] != "patch" || message["from"] == me.as_str() {
                    continue;
                }
                if let Some(sent) = message["patch"]["base"].as_u64() {
                    let sent = start + Duration::from_micros(sent);
                    mine.latencies
                        .push(arrived.duration_since(sent).as_secs_f64() * 1000.0);
                }
            }
            Some(Ok(_)) => {}
            _ => {
                // A connection that ends before the end of the run is a disconnect.
                mine.disconnected = Instant::now() < end;
                break;
            }
        }
    }
    let _ = ticker.await;
    if let Ok((sent, bytes, largest, failed)) = writer.await {
        mine.sent = sent;
        mine.sent_bytes = bytes;
        mine.largest_sent = largest;
        mine.disconnected |= failed;
    }
    counts.lock().await.push(mine);
}

#[tokio::main]
async fn main() {
    let options = match options() {
        Ok(options) => Arc::new(options),
        Err(message) => {
            eprintln!("{message}");
            std::process::exit(2);
        }
    };
    let start = Instant::now() + Duration::from_millis(500);
    let counts = Arc::new(Mutex::new(Vec::new()));
    let tasks: Vec<_> = (0..options.clients)
        .map(|_| {
            tokio::spawn(participant(
                Arc::clone(&options),
                start,
                Arc::clone(&counts),
            ))
        })
        .collect();
    for task in tasks {
        let _ = task.await;
    }
    let counts = counts.lock().await;
    let seconds = options.duration;
    let sum = |f: fn(&Counts) -> u64| counts.iter().map(f).sum::<u64>();
    let (sent, received) = (sum(|c| c.sent), sum(|c| c.received));
    let (sent_bytes, received_bytes) = (sum(|c| c.sent_bytes), sum(|c| c.received_bytes));
    let latencies: Vec<f64> = counts.iter().flat_map(|c| c.latencies.clone()).collect();
    let latency = summarize(&latencies);
    let disconnects = counts.iter().filter(|c| c.disconnected).count();
    let mean = |bytes: u64, count: u64| bytes.checked_div(count).unwrap_or(0);
    println!(
        "clients {} rate {} Hz duration {} s delay {} ms each way",
        options.clients, options.rate, options.duration, options.delay_ms
    );
    println!(
        "sent {sent} messages ({:.0}/s, {:.0} B/s), mean {} B, largest {} B",
        rate(sent, seconds),
        rate(sent_bytes, seconds),
        mean(sent_bytes, sent),
        counts.iter().map(|c| c.largest_sent).max().unwrap_or(0)
    );
    println!(
        "received {received} messages ({:.0}/s, {:.0} B/s), mean {} B, largest {} B",
        rate(received, seconds),
        rate(received_bytes, seconds),
        mean(received_bytes, received),
        counts.iter().map(|c| c.largest_received).max().unwrap_or(0)
    );
    println!(
        "fan-out latency over {} receipts: p50 {:.1} ms, p95 {:.1} ms, max {:.1} ms",
        latency.count, latency.p50, latency.p95, latency.max
    );
    println!("disconnects {disconnects}");
}
