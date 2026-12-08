//! The facts of the privacy page (change `account-deletion-privacy`, design D2): a public route
//! built from the configuration only. No session read, no cookie set, no store read, no log line.

use std::sync::Arc;

use axum::extract::State;
use axum::http::StatusCode;
use axum::response::Response;
use serde_json::json;

use crate::Hub;
use crate::session::answer;

/// Seconds as whole days, rounded up (a few seconds read as one day).
fn days(seconds: u64) -> u64 {
    seconds.div_ceil(86_400)
}

/// `GET /privacy/facts` (design D2): the contact, the country and the days of the trash, the
/// versions, the unused images and the sessions, and the log days the operator states (change
/// `privacy-reauth-retention`, design D7), nothing else of the configuration.
pub(crate) async fn facts(State(hub): State<Arc<Hub>>) -> Response {
    let config = &hub.config;
    answer(
        StatusCode::OK,
        json!({
            "contact": config.privacy_contact,
            "country": config.privacy_country,
            "trashDays": days(config.trash_seconds),
            "versionDays": days(config.version_retention_seconds),
            "imageDays": days(config.media_grace_seconds),
            "sessionDays": days(config.session_seconds),
            "logDays": config.log_retention_days,
        }),
    )
}
