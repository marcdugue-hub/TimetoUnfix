//! The configuration file of the server (design D8): every limit, each with a default.

use serde::Deserialize;

/// What the operator sets in the configuration file (design D8). Every field has a default; an
/// unknown field is refused, so that a misspelt limit is never silently ignored.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    /// Address and port the server listens on.
    pub listen: String,
    /// The largest frame accepted, in bytes.
    pub max_message_bytes: usize,
    /// Joins beyond this number of participants on one board are refused.
    pub max_participants_per_board: usize,
    /// Boards held at once.
    pub max_boards: usize,
    /// Messages queued for one participant before it is disconnected.
    pub queue_per_participant: usize,
    /// Shapes one document may hold (design D8).
    pub max_shapes_per_document: usize,
    /// The directory of the database (design D4).
    pub data_dir: String,
    /// The longest a changed document waits before it is written, in seconds (design D4).
    pub snapshot_seconds: u64,
    /// How long a room without participant stays in memory, in seconds (design D3).
    pub idle_unload_seconds: u64,
    /// The folder of the web page served beside the boards, if any (design D12).
    pub web_root: Option<String>,
    /// Messages one connection may send per second (design D7).
    pub max_messages_per_second: u32,
    /// Free disk of the data directory under which a warning is logged, in GB (design D11).
    pub min_free_disk_gb: u64,
    /// The share of a limit at which a warning is logged (design D11).
    pub warn_ratio: f64,
    /// The whitelist (change `owner-auth`, design D7): the addresses allowed to become owners.
    pub owners: Vec<OwnerEntry>,
    /// The address of the server as the browsers reach it, for the redirect addresses given to
    /// the providers and the `Origin` checks (change `owner-auth`, design D4, D7).
    pub public_url: Option<String>,
    /// The OpenID Connect providers (change `owner-auth`, design D1, D7).
    pub providers: Providers,
    /// The lifetime of an owner's session, in seconds (change `owner-auth`, design D4).
    pub session_seconds: u64,
    /// Sign-ins in progress held at once (change `owner-auth`, design D3).
    pub max_pending_sign_ins: usize,
    /// The old trust of the join address for the owner role, for local development and the tests
    /// only (change `owner-auth`, design D6).
    pub trust_address_roles: bool,
    /// Bytes of images the server's admin account may hold (change `online-images`, design D6).
    pub admin_quota_bytes: u64,
    /// Bytes of images any other owner account may hold (design D6).
    pub owner_quota_bytes: u64,
    /// The interval of the collection of unused images, in seconds (design D7).
    pub media_gc_seconds: u64,
    /// How long an image stays unused before it is removed, in seconds (design D7).
    pub media_grace_seconds: u64,
    /// How long a deleted board stays in the trash, in seconds (change `documents-page`, D7).
    pub trash_seconds: u64,
    /// The longest title of a board, in characters (change `documents-page`, design D2).
    pub max_title_chars: usize,
    /// The largest `.ttufx` file an owner may import, in bytes (change `online-import-export`, D1).
    pub max_import_bytes: usize,
    /// The most entries an imported archive may list (design D1b).
    pub max_import_entries: usize,
    /// The most bytes an imported archive may unpack to (design D1b).
    pub max_import_unpacked_bytes: u64,
    /// The most imports one owner account runs at once; one more is answered 429 import-running
    /// before its body is read (change `import-one-at-a-time`, design D2).
    pub max_running_imports_per_owner: usize,
    /// The interval of the pointer positions, in milliseconds (change `presence`, design D2).
    #[serde(default = "default_cursor_interval_ms")]
    pub cursor_interval_ms: u64,
    /// How long a selection holds its elements without a message of its holder, in seconds
    /// (change `presence`, design D4).
    #[serde(default = "default_selection_hold_seconds")]
    pub selection_hold_seconds: u64,
    /// The rhythm of the document versions, in seconds (change `document-versions`, design D1).
    pub version_interval_seconds: u64,
    /// How long a version is kept, in seconds (design D3).
    pub version_retention_seconds: u64,
    /// The most versions one document keeps (design D2).
    pub max_versions_per_document: usize,
    /// Requests to the version routes one owner account may make per minute (design D7).
    pub max_version_requests_per_minute: u32,
    /// The contact of the data controller shown on the privacy page, as written (change
    /// `account-deletion-privacy`, design D1); left out, the page says the server states none.
    pub privacy_contact: Option<String>,
    /// The country of the server, an ISO 3166-1 alpha-2 code stored in uppercase (design D1).
    pub privacy_country: Option<String>,
    /// How recent the sign-in at the provider must be to delete an account, in seconds (change
    /// `privacy-reauth-retention`, design D1).
    pub reauth_seconds: u64,
    /// How long the host keeps the server's log lines, in days, as the operator states it for the
    /// privacy page (design D1); left out, the page says the host decides.
    pub log_retention_days: Option<u64>,
    /// The directory of the server's theme (change `server-theme`, design D1); left out, no theme.
    pub theme_dir: Option<String>,
    /// The largest theme file served, in bytes (design D2).
    pub max_theme_file_bytes: u64,
    /// The largest theme served, the sum of its files, in bytes (design D3).
    pub max_theme_bytes: u64,
    /// The directory of the catalogue of page templates (change `server-template-catalogue`,
    /// design D2); left out, an empty catalogue.
    pub templates_dir: Option<String>,
    /// The largest template file, in bytes (design D2).
    pub max_template_bytes: u64,
    /// The most templates the catalogue holds (design D5).
    pub max_templates: usize,
    /// The largest catalogue, the sum of its template files, in bytes (design D5).
    pub max_catalogue_bytes: u64,
    /// The most personal templates one owner keeps (change `personal-page-templates`).
    pub max_personal_templates: usize,
    /// The largest personal template file, in bytes (change `personal-page-templates`).
    pub max_personal_template_bytes: usize,
    /// The most folders one owner keeps, its default folder included (change `board-folders`).
    pub max_folders_per_owner: usize,
    /// The longest body of a board preview, in bytes (change `board-thumbnails`).
    pub max_thumbnail_bytes: usize,
}

fn default_cursor_interval_ms() -> u64 {
    50
}

fn default_selection_hold_seconds() -> u64 {
    60
}

impl Default for Config {
    fn default() -> Self {
        Config {
            listen: "127.0.0.1:7171".to_owned(),
            max_message_bytes: 262_144,
            max_participants_per_board: 20,
            max_boards: 100,
            queue_per_participant: 1024,
            max_shapes_per_document: 10_000,
            data_dir: "data".to_owned(),
            snapshot_seconds: 5,
            idle_unload_seconds: 30,
            web_root: None,
            max_messages_per_second: 50,
            min_free_disk_gb: 10,
            warn_ratio: 0.8,
            owners: Vec::new(),
            public_url: None,
            providers: Providers::default(),
            session_seconds: 2_592_000,
            max_pending_sign_ins: 1000,
            trust_address_roles: false,
            admin_quota_bytes: 5_000_000_000,
            owner_quota_bytes: 1_000_000_000,
            media_gc_seconds: 3600,
            media_grace_seconds: 86_400,
            trash_seconds: 2_592_000,
            max_title_chars: 200,
            max_import_bytes: 104_857_600,
            max_import_entries: 10_000,
            max_import_unpacked_bytes: 268_435_456,
            max_running_imports_per_owner: 1,
            cursor_interval_ms: default_cursor_interval_ms(),
            selection_hold_seconds: default_selection_hold_seconds(),
            version_interval_seconds: 86_400,
            version_retention_seconds: 604_800,
            max_versions_per_document: 20,
            max_version_requests_per_minute: 30,
            privacy_contact: None,
            privacy_country: None,
            reauth_seconds: 300,
            log_retention_days: None,
            theme_dir: None,
            max_theme_file_bytes: 1_048_576,
            max_theme_bytes: 5_242_880,
            templates_dir: None,
            max_template_bytes: 5_242_880,
            max_templates: 100,
            max_catalogue_bytes: 52_428_800,
            max_personal_templates: 100,
            max_personal_template_bytes: 5_242_880,
            max_folders_per_owner: 100,
            max_thumbnail_bytes: 262_144,
        }
    }
}

/// One entry of the whitelist (change `owner-auth`, design D7).
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct OwnerEntry {
    /// The address the provider must confirm.
    pub email: String,
    /// The one entry of the server's admin, owner of the documents made before sign-in.
    #[serde(default)]
    pub admin: bool,
    /// The storage quota of the entry; left out, the admin or the owner quota.
    #[serde(default)]
    pub quota_bytes: Option<u64>,
}

/// The providers of the configuration, by their key (change `owner-auth`, design D7).
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Providers {
    pub google: Option<Provider>,
    pub microsoft: Option<Provider>,
}

/// One OpenID Connect provider (change `owner-auth`, design D1).
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Provider {
    pub issuer: String,
    pub client_id: String,
    pub client_secret: String,
}

/// An address as the whitelist compares it: trimmed, in lowercase (change `owner-auth`, D5).
pub(crate) fn normalised(email: &str) -> String {
    email.trim().to_lowercase()
}

/// True when `host` (without port) is `localhost` or a loopback address.
pub(crate) fn loopback_host(host: &str) -> bool {
    host == "localhost"
        || host
            .parse::<std::net::IpAddr>()
            .is_ok_and(|ip| ip.is_loopback())
}

/// The host of an address `scheme://host[:port][/path]` or `host:port`, brackets kept off.
pub(crate) fn host_of(url: &str) -> &str {
    let rest = url.split_once("://").map_or(url, |(_, rest)| rest);
    let authority = rest.split('/').next().unwrap_or(rest);
    match authority.strip_prefix('[') {
        Some(v6) => v6.split(']').next().unwrap_or(v6),
        None => authority.split(':').next().unwrap_or(authority),
    }
}

/// True when `outer` is `inner` or one of its ancestors (change `server-theme`, design D1):
/// compared on canonical paths when both exist, else on the normalised text of their absolute
/// paths.
fn holds(outer: &std::path::Path, inner: &std::path::Path) -> bool {
    match (outer.canonicalize(), inner.canonicalize()) {
        (Ok(outer), Ok(inner)) => inner.starts_with(outer),
        _ => lexical(inner).starts_with(lexical(outer)),
    }
}

/// `path` made absolute against the current directory, its `.` dropped and its `..` resolved on
/// the text.
fn lexical(path: &std::path::Path) -> std::path::PathBuf {
    use std::path::Component;
    let absolute = if path.is_absolute() {
        path.to_path_buf()
    } else {
        std::env::current_dir().unwrap_or_default().join(path)
    };
    let mut out = std::path::PathBuf::new();
    for part in absolute.components() {
        match part {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other),
        }
    }
    out
}

/// The example configuration file: every field with its default, documented.
pub const EXAMPLE: &str = include_str!("../board-server.example.toml");

impl Providers {
    /// The configured providers with their key.
    pub fn all(&self) -> impl Iterator<Item = (&'static str, &Provider)> {
        [("google", &self.google), ("microsoft", &self.microsoft)]
            .into_iter()
            .filter_map(|(key, p)| p.as_ref().map(|p| (key, p)))
    }
}

impl Config {
    /// Reads a configuration file (TOML).
    pub fn parse(text: &str) -> Result<Config, String> {
        let mut config: Config = toml::from_str(text).map_err(|e| e.to_string())?;
        config.check()?;
        // The privacy fields (change `account-deletion-privacy`, design D1).
        config.privacy_contact = config.privacy_contact.map(|c| c.trim().to_owned());
        if let Some(country) = &config.privacy_country {
            if country.len() != 2 || !country.bytes().all(|b| b.is_ascii_alphabetic()) {
                return Err("privacy_country: two letters, ISO 3166-1".to_owned());
            }
            config.privacy_country = Some(country.to_ascii_uppercase());
        }
        Ok(config)
    }

    /// The checks of the sign-in fields (change `owner-auth`, design D7).
    fn check(&self) -> Result<(), String> {
        let mut seen = std::collections::HashSet::new();
        for entry in &self.owners {
            let email = normalised(&entry.email);
            if !email.contains('@') {
                return Err(format!("owners: the address {:?} has no @", entry.email));
            }
            if !seen.insert(email) {
                return Err("owners: the same address twice".to_owned());
            }
        }
        if self.trust_address_roles && !loopback_host(host_of(&self.listen)) {
            return Err(
                "trust_address_roles: trust_address_roles needs a loopback listen address"
                    .to_owned(),
            );
        }
        if self.providers.all().next().is_some() && self.public_url.is_none() {
            return Err("public_url: required with a provider".to_owned());
        }
        if self.max_running_imports_per_owner == 0 {
            return Err(
                "max_running_imports_per_owner: at least 1 (0 would refuse every import)"
                    .to_owned(),
            );
        }
        // Change `privacy-reauth-retention`, design D1.
        if self.reauth_seconds == 0 {
            return Err("reauth_seconds: at least 1 (0 would refuse every deletion)".to_owned());
        }
        if self.log_retention_days == Some(0) {
            return Err("log_retention_days: at least 1, or left out".to_owned());
        }
        // Change `server-theme`, design D1.
        for (field, cap) in [
            ("max_theme_file_bytes", self.max_theme_file_bytes),
            ("max_theme_bytes", self.max_theme_bytes),
        ] {
            if cap == 0 {
                return Err(format!(
                    "{field}: at least 1 (0 would refuse every theme file)"
                ));
            }
        }
        if let Some(theme) = &self.theme_dir
            && holds(
                std::path::Path::new(theme),
                std::path::Path::new(&self.data_dir),
            )
        {
            return Err(
                "theme_dir: the theme directory may not be the data directory nor hold it"
                    .to_owned(),
            );
        }
        // Change `server-template-catalogue`, design D2.
        for (field, cap) in [
            ("max_template_bytes", self.max_template_bytes),
            ("max_templates", self.max_templates as u64),
            ("max_catalogue_bytes", self.max_catalogue_bytes),
        ] {
            if cap == 0 {
                return Err(format!(
                    "{field}: at least 1 (0 would refuse every template)"
                ));
            }
        }
        // Change `personal-page-templates`.
        for (field, cap) in [
            ("max_personal_templates", self.max_personal_templates),
            (
                "max_personal_template_bytes",
                self.max_personal_template_bytes,
            ),
        ] {
            if cap == 0 {
                return Err(format!(
                    "{field}: at least 1 (0 would refuse every personal template)"
                ));
            }
        }
        // Change `board-folders`.
        if self.max_folders_per_owner == 0 {
            return Err(
                "max_folders_per_owner: at least 1 (0 would leave no room for the default folder)"
                    .to_owned(),
            );
        }
        // Change `board-thumbnails`.
        if self.max_thumbnail_bytes == 0 {
            return Err(
                "max_thumbnail_bytes: at least 1 (0 would refuse every preview)".to_owned(),
            );
        }
        if let Some(templates) = &self.templates_dir {
            let templates = std::path::Path::new(templates);
            let data = std::path::Path::new(&self.data_dir);
            if holds(templates, data) || holds(data, templates) {
                return Err(
                    "templates_dir: the templates directory may not be the data \
                     directory, hold it or lie inside it"
                        .to_owned(),
                );
            }
            if let Some(web) = &self.web_root {
                let web = std::path::Path::new(web);
                if holds(templates, web) || holds(web, templates) {
                    return Err("templates_dir: the templates directory may not be the web \
                         root, hold it or lie inside it"
                        .to_owned());
                }
            }
        }
        if self.owners.iter().filter(|o| o.admin).count() > 1 {
            return Err("owners: two admin entries (one `admin = true` at most)".to_owned());
        }
        for (key, provider) in self.providers.all() {
            let secure = provider.issuer.starts_with("https://");
            let local =
                provider.issuer.starts_with("http://") && loopback_host(host_of(&provider.issuer));
            if !secure && !local {
                return Err(format!(
                    "providers.{key}.issuer: issuer must use https (but on a loopback host)"
                ));
            }
        }
        Ok(())
    }

    /// The storage quota of a whitelist entry: its own, else the admin or the owner quota.
    pub fn entry_quota(&self, entry: &OwnerEntry) -> u64 {
        entry.quota_bytes.unwrap_or(if entry.admin {
            self.admin_quota_bytes
        } else {
            self.owner_quota_bytes
        })
    }

    /// The storage quota of every whitelist entry, in the order of the file.
    pub fn entry_quotas(&self) -> Vec<u64> {
        self.owners.iter().map(|o| self.entry_quota(o)).collect()
    }
}
