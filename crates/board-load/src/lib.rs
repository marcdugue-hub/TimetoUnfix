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
    let mut sorted = samples.to_vec();
    sorted.sort_by(f64::total_cmp);
    let rank = |p: f64| -> f64 {
        if sorted.is_empty() {
            return 0.0;
        }
        let index = ((p * sorted.len() as f64).ceil() as usize).clamp(1, sorted.len()) - 1;
        sorted[index]
    };
    Summary {
        count: sorted.len(),
        p50: rank(0.50),
        p95: rank(0.95),
        max: sorted.last().copied().unwrap_or(0.0),
    }
}

/// Events per second.
pub fn rate(count: u64, seconds: f64) -> f64 {
    if seconds > 0.0 {
        count as f64 / seconds
    } else {
        0.0
    }
}
