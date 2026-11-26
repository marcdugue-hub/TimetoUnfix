//! The result of a command (design D6): the ids it created, changed and deleted, or the error that
//! says what to change.

use board_model::ShapeId;
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

/// What a command did, or why it did nothing.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct CommandOutcome {
    pub ok: bool,
    pub created: Vec<ShapeId>,
    pub changed: Vec<ShapeId>,
    pub deleted: Vec<ShapeId>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub page: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub group: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub error: Option<CommandError>,
}

/// Why a command failed: a code, an English message that says what to change, a JSON Pointer into
/// the command, and the data that helps.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct CommandError {
    pub code: ErrorCode,
    pub message: String,
    pub pointer: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub candidates: Vec<Candidate>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub min: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub max: Option<f64>,
}

/// The codes of the errors (design D6).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum ErrorCode {
    InvalidCommand,
    UnknownKind,
    UnsupportedKind,
    NotFound,
    Ambiguous,
    NotAContainer,
    NotInside,
    OutOfBounds,
    InvalidValue,
    IncompatibleKind,
    NotResizable,
    Unique,
    MissingPicture,
    Busy,
    InvalidImage,
    NotConnectable,
    NotFree,
    LastPage,
}

/// An element a reference could mean, or a kind a value could be: its id (or key) and its path of
/// labels.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Candidate {
    pub id: String,
    pub path: String,
}

impl CommandOutcome {
    /// The outcome of a text that is not a command: the channel that parses calls it with the
    /// message of its parser (design D11).
    pub fn invalid(message: &str) -> Self {
        Self::failed(CommandError::new(
            ErrorCode::InvalidCommand,
            &format!("This is not a command: {message}."),
            "",
        ))
    }

    /// The outcome of a command that failed with `error`.
    pub fn failed(error: CommandError) -> Self {
        Self {
            ok: false,
            error: Some(error),
            ..Self::default()
        }
    }
}

impl CommandError {
    /// An error with no extra data.
    pub fn new(code: ErrorCode, message: &str, pointer: &str) -> Self {
        Self {
            code,
            message: message.to_owned(),
            pointer: pointer.to_owned(),
            candidates: Vec::new(),
            min: None,
            max: None,
        }
    }
}
