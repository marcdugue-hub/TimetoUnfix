//! The statistics the load tool prints (collab-spike, design D9).

use board_load::{Summary, rate, summarize};

#[test]
fn the_percentiles_are_nearest_rank() {
    let samples: Vec<f64> = (1..=100).rev().map(f64::from).collect();
    assert_eq!(
        summarize(&samples),
        Summary {
            count: 100,
            p50: 50.0,
            p95: 95.0,
            max: 100.0,
        }
    );
}

#[test]
fn a_single_sample_is_every_percentile() {
    assert_eq!(
        summarize(&[7.5]),
        Summary {
            count: 1,
            p50: 7.5,
            p95: 7.5,
            max: 7.5,
        }
    );
}

#[test]
fn no_sample_gives_zeros() {
    assert_eq!(
        summarize(&[]),
        Summary {
            count: 0,
            p50: 0.0,
            p95: 0.0,
            max: 0.0,
        }
    );
}

#[test]
fn a_rate_is_per_second() {
    assert_eq!(rate(1000, 4.0), 250.0);
    assert_eq!(rate(5, 0.0), 0.0);
}
