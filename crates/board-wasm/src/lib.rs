//! WebAssembly binding of `board-core`. It exposes the core and nothing else: the page forwards
//! raw input and draws the deltas it gets back.

/// The glue between the editor and the codec, shared with the command line (`agent-cli`, D2).
pub use board_io as file;

use board_core::stacking::StackCommands;
use board_core::{
    Camera, Connector, Definitions, Delta, Document, DocumentColor, DocumentProperties, Editor,
    ExportSettings, Fragment, HistoryCounts, Input, LegendRow, Pt, RichText, richtext,
};
use board_file::OpenError;
use board_file::image::{self, ImageError};
use serde::Serialize;
use tsify::{Ts, Tsify};
use wasm_bindgen::prelude::*;

/// Why a file was refused, for the page to show an alert in the language of the interface.
/// The filled slots of the document colours, in slot order (change `document-colors`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Tsify)]
pub struct DocumentColors {
    pub colors: Vec<DocumentColor>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub enum OpenCode {
    FileFormatTooNew,
    InvalidFile,
}

impl From<OpenError> for OpenCode {
    fn from(e: OpenError) -> Self {
        match e {
            OpenError::FileFormatTooNew => OpenCode::FileFormatTooNew,
            OpenError::InvalidFile => OpenCode::InvalidFile,
        }
    }
}

/// The outcome of opening a file: what to draw, or why it was refused.
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub enum OpenResult {
    Ok(Box<Delta>),
    Error(OpenCode),
}

/// Why an image file was refused, for the page to name the file and the reason in the language of
/// the interface (image-import).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub enum ImageCode {
    TooLarge,
    Unsupported,
    Unsafe,
}

impl From<ImageError> for ImageCode {
    fn from(e: ImageError) -> Self {
        match e {
            ImageError::TooLarge => ImageCode::TooLarge,
            ImageError::Unsupported => ImageCode::Unsupported,
            ImageError::Unsafe => ImageCode::Unsafe,
        }
    }
}

/// An image file that was taken in: the identity of its asset, its media type and the natural size
/// of its picture.
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct ImageInfo {
    pub asset_id: String,
    /// The asset is new to the session: the page may discard it if it cannot decode the picture.
    pub fresh: bool,
    pub mime: String,
    pub width: f64,
    pub height: f64,
}

/// The outcome of taking in an image file: the asset, or why it was refused.
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub enum ImageResult {
    Ok(ImageInfo),
    Error(ImageCode),
}

/// A page template taken into the session (change `insert-page-template`, design D1): the assets to
/// send to the board, those new to the session, and the name of its page; or the code of the
/// refusal (`too-large-unpacked`, `not-one-page`, `too-new`, `invalid-file`, `bad-image`).
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub enum TemplateTaken {
    Ok {
        assets: Vec<String>,
        fresh: Vec<String>,
        page: String,
    },
    Error(String),
}

/// The code of a refused template (design D3).
fn template_code(e: board_file::TemplateError) -> String {
    match e {
        board_file::TemplateError::TooLarge => "too-large-unpacked",
        board_file::TemplateError::NotOnePage => "not-one-page",
        board_file::TemplateError::Open(board_file::OpenError::FileFormatTooNew) => "too-new",
        board_file::TemplateError::Open(board_file::OpenError::InvalidFile) => "invalid-file",
    }
    .to_owned()
}

/// The largest image file taken in, in bytes. The page and the desktop shell hold a copy of this
/// number to refuse a file before they read it, and a test pins the three to the same literal.
#[wasm_bindgen]
pub fn max_image_bytes() -> u32 {
    image::MAX_BYTES as u32
}

/// The drag distance of the board, in screen pixels (change `palette-drag-drop`, design D4): the
/// page starts a palette drag at the same distance as a drag on the board, without repeating it.
#[wasm_bindgen]
pub fn drag_distance() -> f64 {
    board_core::editor::DRAG_DISTANCE
}

/// The rows of the legend (spec `legend`, design D3): a key and numbers each, never a text. The page
/// names them in the language of the document.
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct LegendRows {
    pub rows: Vec<LegendRow>,
}

/// A command whose images were taken in (change `agent-commands-board`, design D9): the command
/// to send, with its pictures in place of its bytes, and the assets added fresh; or the outcome
/// of a refusal, which added nothing.
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct PreparedCommand {
    #[serde(skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub command: Option<board_core::commands::Command>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub outcome: Option<board_core::commands::CommandOutcome>,
    pub fresh: Vec<String>,
}

/// The vocabulary of the command language (change `agent-commands`, design D13).
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct KindList {
    pub kinds: Vec<board_core::commands::kinds::KindInfo>,
}

/// The kinds of the definitions table as the command language lists them (design D13).
#[wasm_bindgen]
pub fn kinds() -> Result<Ts<KindList>, JsError> {
    Ok(KindList {
        kinds: board_core::commands::kinds::kinds(),
    }
    .into_ts()?)
}

/// The JSON Schema of the commands (design D9).
#[wasm_bindgen]
pub fn command_schema() -> String {
    board_core::commands::COMMAND_SCHEMA.to_owned()
}

/// The structure of a text string (rich-post-it, design D2). Reading never fails: every string is
/// a text. The page never parses the format, it asks here.
#[wasm_bindgen]
pub fn read_text(text: &str) -> Result<Ts<RichText>, JsError> {
    Ok(richtext::read(text).into_ts()?)
}

/// The canonical string of a text structure: the one written in the document.
#[wasm_bindgen]
pub fn write_text(text: Ts<RichText>) -> Result<String, JsError> {
    Ok(richtext::write(&text.to_rust()?))
}

/// The address a link gets from what the user typed (completed with `https://`), or nothing
/// when its scheme is not accepted.
#[wasm_bindgen]
pub fn link_address(input: &str) -> Option<String> {
    richtext::link_address(input)
}

/// The point of the label of a connector on its route, at the fraction it holds (connector-label,
/// design D7): the page draws the label where the core hits it, from one function.
#[wasm_bindgen]
pub fn connector_label_point(connector: Ts<Connector>) -> Result<Ts<Pt>, JsError> {
    let c = connector.to_rust()?;
    Ok(board_core::connectors::point_at(c.route, &c.points, c.label_at()).into_ts()?)
}

/// The fragment a clipboard text holds, or nothing when the text is not a valid copy of this
/// application (clipboard, design D4). The page ignores a paste of anything else.
#[wasm_bindgen]
pub fn read_clipboard(text: &str) -> Result<Option<Ts<Fragment>>, JsError> {
    file::read_clipboard(text)
        .map(|f| f.into_ts())
        .transpose()
        .map_err(JsError::from)
}

/// True when a clipboard text claims to be a copy of this application, readable or not
/// (clipboard, "Pasting what this application did not copy"): such a text is never pasted as a
/// text.
#[wasm_bindgen]
pub fn is_marked_copy(text: &str) -> bool {
    file::is_marked_copy(text)
}

/// A pasted text as the core stores it, and whether it was cut at the limit.
#[derive(Debug, Clone, PartialEq, Serialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct PastedText {
    pub text: String,
    pub cut: bool,
}

/// The canonical text of a plain text pasted on the board (read as Markdown when it holds a
/// construct, as typed otherwise, at most 10 000 drawn characters), or nothing when it is blank
/// (paste-markdown, design D4).
#[wasm_bindgen]
pub fn pasted_plain(text: &str) -> Result<Option<Ts<PastedText>>, JsError> {
    file::pasted_plain(text)
        .map(|(text, cut)| PastedText { text, cut }.into_ts())
        .transpose()
        .map_err(JsError::from)
}

/// The canonical text of a structure the page read from a pasted HTML (at most 10 000 drawn
/// characters), or nothing when it holds no text.
#[wasm_bindgen]
pub fn pasted_rich(text: Ts<RichText>) -> Result<Option<Ts<PastedText>>, JsError> {
    file::pasted_rich(text.to_rust()?)
        .map(|(text, cut)| PastedText { text, cut }.into_ts())
        .transpose()
        .map_err(JsError::from)
}

/// The structure of a plain text pasted into an open text: Markdown or plain paragraphs, no cut.
#[wasm_bindgen]
pub fn pasted_plain_structure(text: &str) -> Result<Ts<RichText>, JsError> {
    Ok(file::pasted_plain_structure(text).into_ts()?)
}

/// The `.ttufx` bytes of `document` titled `title`, without a session (change
/// `online-import-export`, design D4): the bytes of asset `ids[i]` are the next `sizes[i]` bytes of
/// `blob`. `now` (ISO 8601 UTC) and `app_version` come from the page.
#[wasm_bindgen]
pub fn encode_document(
    document: Ts<Document>,
    title: &str,
    ids: Vec<String>,
    blob: &[u8],
    sizes: Vec<u32>,
    now: &str,
    app_version: &str,
) -> Result<Vec<u8>, JsError> {
    let mut assets = std::collections::BTreeMap::new();
    let mut at = 0usize;
    for (id, size) in ids.into_iter().zip(sizes) {
        let end = at + size as usize;
        let bytes = blob
            .get(at..end)
            .ok_or_else(|| JsError::new("cannot save: the assets are cut short"))?;
        assets.insert(id, bytes.to_vec());
        at = end;
    }
    file::encode_document(&document.to_rust()?, title, &assets, now, app_version)
        .map_err(|e| JsError::new(&format!("cannot save: {e:?}")))
}

/// The `.ttufx` bytes of a new board made from the page template `bytes` (change
/// `insert-page-template`, design D4): its one page alone, no frame, no slide sequence, an empty
/// title. A refusal is an error whose message is its code (`too-large-unpacked`, `not-one-page`,
/// `too-new`, `invalid-file`).
#[wasm_bindgen]
pub fn template_file(bytes: &[u8], now: &str, app_version: &str) -> Result<Vec<u8>, JsError> {
    file::template_file(bytes, now, app_version).map_err(|e| JsError::new(&template_code(e)))
}

/// One board: a document, its history and the session state.
#[wasm_bindgen]
pub struct Board {
    editor: Editor,
}

impl Default for Board {
    fn default() -> Self {
        Self::new()
    }
}

#[wasm_bindgen]
impl Board {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Board {
        Board {
            editor: Editor::new(),
        }
    }

    /// The table of definitions of the kinds of shape. The page loads it once at start and draws
    /// every shape from it.
    pub fn definitions(&self) -> Result<Ts<Definitions>, JsError> {
        Ok(Definitions::all().into_ts()?)
    }

    /// The rows of the legend for the document as it is now: one pure function of the shapes, never
    /// recorded. The page reads it when a delta touches the shapes while it draws a legend.
    pub fn legend_rows(&self) -> Result<Ts<LegendRows>, JsError> {
        Ok(LegendRows {
            rows: self.editor.legend_rows(),
        }
        .into_ts()?)
    }

    /// The document as a tree an agent reads, with the warnings (change `agent-commands`, design
    /// D10). Changes nothing.
    pub fn describe(&self) -> Result<Ts<board_core::commands::describe::Description>, JsError> {
        Ok(self.editor.describe().into_ts()?)
    }

    /// The document as a short indented text (design D10). Changes nothing.
    pub fn describe_text(&self) -> String {
        self.editor.describe_text()
    }

    /// Replaces the document (fixtures, first paint) and returns the full delta.
    pub fn seed(&mut self, doc: Ts<Document>) -> Result<Ts<Delta>, JsError> {
        self.editor.seed(doc.to_rust()?);
        Ok(self.editor.full_delta().into_ts()?)
    }

    /// Handles one raw input event and returns what to redraw.
    pub fn handle(&mut self, input: Ts<Input>) -> Result<Ts<Delta>, JsError> {
        Ok(self.editor.handle(input.to_rust()?).into_ts()?)
    }

    /// The bytes of the `.ttufx` file of this document. `now` is an ISO 8601 UTC time given by
    /// the host (the core reads no clock); `app_version` is the version of the application.
    /// Saving changes nothing in the session.
    pub fn save(&mut self, now: &str, app_version: &str) -> Result<Vec<u8>, JsError> {
        file::save_bytes(&mut self.editor, now, app_version)
            .map_err(|e| JsError::new(&format!("cannot save: {e:?}")))
    }

    /// Opens a `.ttufx` file. The document is replaced only when the whole file is valid; a
    /// refusal returns its code and leaves the session as it was.
    pub fn open(&mut self, bytes: &[u8]) -> Result<Ts<OpenResult>, JsError> {
        let result = match file::open_bytes(&mut self.editor, bytes) {
            Ok(delta) => OpenResult::Ok(Box::new(delta)),
            Err(e) => OpenResult::Error(e.into()),
        };
        Ok(result.into_ts()?)
    }

    /// Checks a `.ttufx` file without opening it and without touching the session: nothing when it
    /// is valid, otherwise why it is refused. The page checks before it asks for a new window.
    pub fn check_file(&self, bytes: &[u8]) -> Result<Option<Ts<OpenCode>>, JsError> {
        file::check_file(bytes)
            .err()
            .map(|e| OpenCode::from(e).into_ts())
            .transpose()
            .map_err(JsError::from)
    }

    /// The clipboard text of the selection, or nothing when nothing is selected. Copying changes
    /// nothing in the session; the page's cut writes this text and then deletes the selection.
    pub fn copy_text(&self) -> Option<String> {
        file::copy_text(&self.editor)
    }

    /// Adds an asset to the session and returns its identity (the SHA-256 of its bytes).
    pub fn add_asset(&mut self, mime: &str, bytes: &[u8]) -> String {
        file::add_asset_bytes(&mut self.editor, mime, bytes.to_vec())
    }

    /// Takes in the bytes of an image file: validates it, strips the metadata of a JPEG and a PNG,
    /// sanitizes an SVG, hashes what is stored and adds the asset to the session (image-import,
    /// design D2). Not an undo step. The name and the media type the host gives are not inputs:
    /// the content decides. A refusal adds nothing.
    pub fn prepare_image(&mut self, bytes: &[u8]) -> Result<Ts<ImageResult>, JsError> {
        let result = match file::prepare_image(&mut self.editor, bytes) {
            Ok(p) => ImageResult::Ok(ImageInfo {
                asset_id: p.asset_id,
                fresh: p.fresh,
                mime: p.mime.to_owned(),
                width: p.width,
                height: p.height,
            }),
            Err(e) => ImageResult::Error(e.into()),
        };
        Ok(result.into_ts()?)
    }

    /// Takes the page template `bytes` into the session as the pending template (change
    /// `insert-page-template`, design D1): see `file::take_template`. Not an undo step.
    pub fn take_template(&mut self, bytes: &[u8]) -> Result<Ts<TemplateTaken>, JsError> {
        let result = match file::take_template(&mut self.editor, bytes) {
            Ok(t) => TemplateTaken::Ok {
                assets: t.assets,
                fresh: t.fresh,
                page: t.page,
            },
            Err(file::TakeError::Template(e)) => TemplateTaken::Error(template_code(e)),
            Err(file::TakeError::BadImage) => TemplateTaken::Error("bad-image".to_owned()),
        };
        Ok(result.into_ts()?)
    }

    /// Drops the pending template and the assets `fresh` it added that no shape uses (design D1).
    pub fn discard_taken_template(&mut self, fresh: Vec<String>) {
        file::discard_taken_template(&mut self.editor, &fresh);
    }

    /// Takes in the image bytes of a command before it is sent (change `agent-commands-board`,
    /// design D9): see `file::prepare_command_images`.
    pub fn prepare_command(
        &mut self,
        command: Ts<board_core::commands::Command>,
    ) -> Result<Ts<PreparedCommand>, JsError> {
        let mut command = command.to_rust()?;
        let prepared = match file::prepare_command_images(&mut self.editor, &mut command) {
            Ok(fresh) => PreparedCommand {
                command: Some(command),
                outcome: None,
                fresh,
            },
            Err(outcome) => PreparedCommand {
                command: None,
                outcome: Some(outcome),
                fresh: Vec::new(),
            },
        };
        Ok(prepared.into_ts()?)
    }

    /// Forgets an asset that no shape uses (a refused image, see `prepare_image`). An asset a shape
    /// names is kept.
    pub fn discard_asset(&mut self, id: &str) {
        self.editor.discard_asset(id);
    }

    /// The bytes of an asset, if the session holds it.
    pub fn asset(&self, id: &str) -> Option<Vec<u8>> {
        self.editor.asset(id).map(<[u8]>::to_vec)
    }

    /// Everything, as after a seed.
    pub fn full_delta(&mut self) -> Result<Ts<Delta>, JsError> {
        Ok(self.editor.full_delta().into_ts()?)
    }

    pub fn document(&self) -> Result<Ts<Document>, JsError> {
        Ok(self.editor.document().clone().into_ts()?)
    }

    /// The one-page document of the page `page_id` as a personal template (change
    /// `personal-page-templates`, design D8): the page builds its file as a Save does.
    pub fn page_template(&self, page_id: &str) -> Result<Ts<Document>, JsError> {
        let page = board_model::PageId::new(page_id);
        Ok(board_core::template::page_template(self.editor.document(), &page).into_ts()?)
    }

    /// Allows or refuses frames in this session: the template editor refuses them, so that a
    /// paste leaves them out (change `personal-page-templates`, design D9).
    pub fn set_frames_allowed(&mut self, on: bool) {
        self.editor.set_frames_allowed(on);
    }

    /// The language the document records (`i18n`, `document-file`), or nothing when it records
    /// none: the page then follows the locale of the host. No new state and no copy kept: the page
    /// reads it after a seed, after an open and after a change with the language control.
    pub fn language(&self) -> Option<String> {
        self.editor.document().language.clone()
    }

    /// The choices of the Export dialog the document records (`export`, `document-file`), or
    /// nothing when it records none: the dialog then starts from its defaults. No new state and no
    /// copy kept: the page reads it when it opens the dialog.
    pub fn export_settings(&self) -> Result<Option<Ts<ExportSettings>>, JsError> {
        self.editor
            .export_settings()
            .map(|s| s.into_ts())
            .transpose()
            .map_err(JsError::from)
    }

    /// The three properties of the dialog (spec `document-properties`, design D1): the title and
    /// the author of the manifest and the description of the document. No new state and no copy
    /// kept: the page reads them when it opens the dialog.
    pub fn properties(&self) -> Result<Ts<DocumentProperties>, JsError> {
        Ok(self.editor.document().properties().into_ts()?)
    }

    /// The filled slots of the document colours (change `document-colors`, design D7): the page
    /// reads them for the pickers and the Properties dialog. No copy kept.
    pub fn document_colors(&self) -> Result<Ts<DocumentColors>, JsError> {
        Ok(DocumentColors {
            colors: self.editor.document().document_colors.clone(),
        }
        .into_ts()?)
    }

    /// The host confirmed the write of the document: the revision is now the saved one (spec
    /// `undo-redo`, design D1). Not an input, so it enters neither the event log nor the parity
    /// fixtures; the page calls it after the host confirmed the write, never before.
    pub fn mark_saved(&mut self) {
        self.editor.mark_saved();
    }

    pub fn history(&self) -> Result<Ts<HistoryCounts>, JsError> {
        Ok(HistoryCounts {
            undo: self.editor.undo_count(),
            redo: self.editor.redo_count(),
        }
        .into_ts()?)
    }

    /// Which of the four commands of the free stack would change the order for the current
    /// selection (`stacking-order`, design D6): the page asks when the context menu opens.
    pub fn stack_commands(&self) -> Result<Ts<StackCommands>, JsError> {
        Ok(self.editor.stack_commands().into_ts()?)
    }

    pub fn selection(&self) -> Vec<String> {
        self.editor
            .selection()
            .iter()
            .map(|s| s.0.clone())
            .collect()
    }

    /// Fixture: places the camera and returns the delta to draw.
    pub fn set_camera(&mut self, camera: Ts<Camera>) -> Result<Ts<Delta>, JsError> {
        Ok(self.editor.set_camera(camera.to_rust()?).into_ts()?)
    }

    /// Whether a touch press at this screen point (relative to the board) lands on the background
    /// (change `mobile-touch`, design D4). A query, not an input: nothing is recorded.
    pub fn touches_background(&self, x: f64, y: f64) -> bool {
        self.editor.touches_background(x, y)
    }

    pub fn camera(&self) -> Result<Ts<Camera>, JsError> {
        Ok(self.editor.camera().into_ts()?)
    }

    pub fn to_screen(&self, x: f64, y: f64) -> Result<Ts<Pt>, JsError> {
        let (x, y) = self.editor.to_screen(x, y);
        Ok(Pt { x, y }.into_ts()?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::Settings;

    #[test]
    fn the_page_reads_the_export_choices_of_the_document_or_nothing() {
        let mut board = Board::new();
        assert_eq!(board.editor.export_settings(), None);
        let choice = ExportSettings {
            format: board_model::ExportFormat::Svg,
            scale: 2,
            background: true,
            grid: false,
        };
        board.editor.seed(Document {
            export: Some(choice),
            ..Document::default()
        });
        assert_eq!(board.editor.export_settings(), Some(choice));
    }

    #[test]
    fn the_page_reads_the_language_of_the_document_or_nothing() {
        let mut board = Board::new();
        assert_eq!(board.language(), None);
        board.editor.seed(Document {
            settings: Settings::default(),
            language: Some("fr".to_owned()),
            ..Document::default()
        });
        assert_eq!(board.language().as_deref(), Some("fr"));
        board.editor.seed(Document::default());
        assert_eq!(board.language(), None);
    }
}
