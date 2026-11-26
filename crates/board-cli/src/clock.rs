//! The time of a save (change `agent-cli`, design D4): the command line, a shell, reads the system
//! clock; the core reads none.

/// `millis` since 1970-01-01 UTC as ISO 8601 with milliseconds, the form of `Date.toISOString()`.
pub fn iso_utc(millis: u64) -> String {
    let _ = millis;
    todo!()
}

#[cfg(test)]
mod tests {
    use super::iso_utc;

    #[test]
    fn the_epoch_is_written_with_milliseconds() {
        assert_eq!(iso_utc(0), "1970-01-01T00:00:00.000Z");
    }

    #[test]
    fn a_time_is_written_as_the_page_writes_it() {
        assert_eq!(iso_utc(1_764_115_200_123), "2025-11-26T00:00:00.123Z");
        assert_eq!(iso_utc(1_764_160_496_007), "2025-11-26T12:34:56.007Z");
    }

    #[test]
    fn a_leap_day_is_a_day() {
        // 2024-02-29T23:59:59.999Z, then the next millisecond is the first of March.
        assert_eq!(iso_utc(1_709_251_199_999), "2024-02-29T23:59:59.999Z");
        assert_eq!(iso_utc(1_709_251_200_000), "2024-03-01T00:00:00.000Z");
    }
}
