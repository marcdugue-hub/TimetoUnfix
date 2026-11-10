//! The connector style bar, core side (spec `connectors`, change `connector-style`, design D4).

use super::Editor;
use crate::input::ConnectorStyleChange;

impl Editor {
    /// Applies one choice of the connector style bar to every selected connector.
    pub(super) fn set_connector_style(&mut self, _change: ConnectorStyleChange) {
        todo!()
    }
}
