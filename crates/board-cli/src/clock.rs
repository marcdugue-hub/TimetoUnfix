//! The time of a save (change `agent-cli`, design D4): the command line, a shell, reads the system
//! clock; the core reads none.

/// `millis` since 1970-01-01 UTC as ISO 8601 with milliseconds, the form of `Date.toISOString()`.
pub fn iso_utc(millis: u64) -> String {
    let days = millis / 86_400_000;
    let rest = millis % 86_400_000;
    let (year, month, day) = civil_from_days(days);
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}.{:03}Z",
        rest / 3_600_000,
        rest / 60_000 % 60,
        rest / 1_000 % 60,
        rest % 1_000
    )
}

/// The current time, as `iso_utc` writes it.
pub fn now() -> String {
    let millis = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0);
    iso_utc(millis)
}

/// The civil date of a day counted from 1970-01-01 (the algorithm of Howard Hinnant, for days on
/// or after the epoch).
fn civil_from_days(days: u64) -> (u64, u64, u64) {
    let z = days + 719_468;
    let era = z / 146_097;
    let doe = z % 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + u64::from(month <= 2);
    (year, month, day)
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
