//! The statistics of `board-load` (collab-spike, design D9): latency percentiles and rates.

/// The latencies of a run, in milliseconds.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Summary {
    pub count: usize,
    pub p50: f64,
    pub p95: f64,
    pub max: f64,
}

/// The count, the median, the 95th percentile (nearest rank) and the maximum of `samples`; all
/// zero when there is none.
pub fn summarize(samples: &[f64]) -> Summary {
    let _ = samples;
    todo!()
}

/// Events per second.
pub fn rate(count: u64, seconds: f64) -> f64 {
    let _ = (count, seconds);
    todo!()
}
