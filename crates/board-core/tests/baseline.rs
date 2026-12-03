//! Cost of the core alone on the baseline of decision 0008 (10 Bases, 200 shapes, one Base
//! dragged with its 19 members). Informational: run with
//! `cargo test -p board-core --release --test baseline -- --ignored --nocapture`.

use std::time::Instant;

use board_core::{Document, Editor, Input, KindId, Mods, Settings, Shape, ShapeId};

fn baseline() -> Document {
    let mut shapes = Vec::new();
    for (n, name) in ["D", "E", "F", "G", "H", "I", "J", "K", "L", "M"]
        .iter()
        .enumerate()
    {
        let x = 100.0 + (n % 5) as f64 * 320.0;
        let y = 100.0 + (n / 5) as f64 * 320.0;
        shapes.push(Shape {
            id: ShapeId::new(name),
            kind: KindId::new("base"),
            parent: None,
            x,
            y,
            w: 200.0,
            h: 200.0,
            angle: None,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            vertical_align: None,
            text_box: None,
            stroke: None,
            stroke_width: None,
            dash: None,
            radius: None,
            no_fill: None,
            connector: None,
            number: None,
            asset: None,
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
        });
        for i in 0..19 {
            shapes.push(Shape {
                id: ShapeId::new(&format!("{name}-m{i}")),
                kind: KindId::new("crewBar"),
                parent: Some(ShapeId::new(name)),
                x: x + 60.0,
                y: y + 20.0 + f64::from(i) * 8.0,
                w: 80.0,
                h: 8.0,
                angle: None,
                text: None,
                avatar: None,
                fill: None,
                icon_fill: None,
                font: None,
                text_color: None,
                vertical_align: None,
                text_box: None,
                stroke: None,
                stroke_width: None,
                dash: None,
                radius: None,
                no_fill: None,
                connector: None,
                number: None,
                asset: None,
                text_fit: false,
                color_refs: None,
                font_size: None,
                locked: false,
                name: None,
                group: None,
            });
        }
    }
    Document {
        shapes,
        settings: Settings::default(),
        ..Document::default()
    }
}

fn micros(mut v: Vec<f64>) -> String {
    v.sort_by(f64::total_cmp);
    let p = |q: f64| v[((q * v.len() as f64).ceil() as usize).clamp(1, v.len()) - 1];
    format!(
        "p50 {:.0} us, p95 {:.0} us, max {:.0} us",
        p(0.5),
        p(0.95),
        v[v.len() - 1]
    )
}

fn run(path: impl Fn(usize) -> (f64, f64)) -> Vec<f64> {
    let mut e = Editor::new();
    e.seed(baseline());
    e.set_camera(board_core::Camera {
        x: 0.0,
        y: 0.0,
        zoom: 0.6,
    });
    let (sx, sy) = e.to_screen(100.0, 200.0);
    let m = Mods::default();
    e.handle(Input::PointerDown {
        x: sx,
        y: sy,
        button: 0,
        mods: m,
        t: 0.0,
    });
    let mut times = Vec::new();
    for i in 1..=120 {
        let (dx, dy) = path(i);
        let t0 = Instant::now();
        e.handle(Input::PointerMove {
            x: sx + dx * 0.6,
            y: sy + dy * 0.6,
            mods: m,
            t: 0.0,
        });
        times.push(t0.elapsed().as_secs_f64() * 1e6);
    }
    e.handle(Input::PointerUp {
        x: sx,
        y: sy,
        button: 0,
        mods: m,
        t: 0.0,
    });
    times
}

#[test]
#[ignore = "informational measure"]
fn baseline_native_cost() {
    let free = run(|i| {
        let a = i as f64 / 120.0 * std::f64::consts::TAU;
        (40.0 * libm::sin(a), 40.0 * (1.0 - libm::cos(a)))
    });
    let engaged = run(|i| (300.0 * i as f64 / 120.0, 0.0));
    println!("native free drag:      {}", micros(free));
    println!("native engaged clamp:  {}", micros(engaged));
}
