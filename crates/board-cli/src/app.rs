//! Finding the app that renders (change `agent-render`, design D3): `--app`, else `TTUFX_APP`,
//! else the app the binary ships in. Pure over the file system it is given, so that a unit test
//! checks every layout.

use std::ffi::OsString;
use std::path::{Path, PathBuf};

/// What the lookup reads from the file system.
pub(crate) trait Files {
    fn is_file(&self, path: &Path) -> bool;
    fn is_dir(&self, path: &Path) -> bool;
    fn read(&self, path: &Path) -> Option<String>;
}

/// The command that starts the app: the program and the arguments before the request.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct AppCommand {
    pub program: PathBuf,
    pub args: Vec<OsString>,
}

/// The app to start: `flag` (`--app`) wins over `env` (`TTUFX_APP`), which wins over `beside`
/// (the app the binary ships in). A named value that does not exist is not found and does not
/// fall through to the next source.
pub(crate) fn app_command(
    flag: Option<&Path>,
    env: Option<&Path>,
    beside: Option<&Path>,
    files: &dyn Files,
) -> Option<AppCommand> {
    let _ = (flag, env, beside, files);
    todo!("app_command")
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;

    /// A file system of a few paths: files with their texts, and folders.
    #[derive(Default)]
    struct Fake {
        files: BTreeMap<PathBuf, String>,
        dirs: Vec<PathBuf>,
    }

    impl Fake {
        fn file(mut self, path: &str, text: &str) -> Self {
            self.files.insert(PathBuf::from(path), text.to_owned());
            self
        }
        fn dir(mut self, path: &str) -> Self {
            self.dirs.push(PathBuf::from(path));
            self
        }
    }

    impl Files for Fake {
        fn is_file(&self, path: &Path) -> bool {
            self.files.contains_key(path)
        }
        fn is_dir(&self, path: &Path) -> bool {
            self.dirs.iter().any(|d| d == path)
        }
        fn read(&self, path: &Path) -> Option<String> {
            self.files.get(path).cloned()
        }
    }

    fn plain(program: &str) -> AppCommand {
        AppCommand {
            program: PathBuf::from(program),
            args: Vec::new(),
        }
    }

    /// Render finds the app that draws › --app wins over TTUFX_APP (the lookup).
    #[test]
    fn app_wins_over_ttufx_app_and_the_app_beside_the_binary() {
        let files = Fake::default()
            .file("/a/TimeToUnfix", "")
            .file("/b/TimeToUnfix", "")
            .file("/c/TimeToUnfix", "");
        let a = Path::new("/a/TimeToUnfix");
        let b = Path::new("/b/TimeToUnfix");
        let c = Path::new("/c/TimeToUnfix");
        assert_eq!(
            app_command(Some(a), Some(b), Some(c), &files),
            Some(plain("/a/TimeToUnfix"))
        );
        assert_eq!(
            app_command(None, Some(b), Some(c), &files),
            Some(plain("/b/TimeToUnfix"))
        );
        assert_eq!(
            app_command(None, None, Some(c), &files),
            Some(plain("/c/TimeToUnfix"))
        );
        assert_eq!(app_command(None, None, None, &files), None);
    }

    /// Render finds the app that draws: a named path that does not exist is not found, and does
    /// not fall through to the next source (design D3, point 3).
    #[test]
    fn a_named_app_that_does_not_exist_is_not_found() {
        let files = Fake::default()
            .file("/b/TimeToUnfix", "")
            .file("/c/TimeToUnfix", "");
        let nowhere = Path::new("/nowhere");
        let b = Path::new("/b/TimeToUnfix");
        let c = Path::new("/c/TimeToUnfix");
        assert_eq!(app_command(Some(nowhere), Some(b), Some(c), &files), None);
        assert_eq!(app_command(None, Some(nowhere), Some(c), &files), None);
        // The app beside the binary is not named: when it is missing, nothing is found.
        assert_eq!(app_command(None, None, Some(nowhere), &files), None);
    }

    /// Render finds the app that draws: a checkout starts its own Electron on its shell.
    #[test]
    fn a_checkout_starts_its_electron_on_its_shell() {
        let files = Fake::default()
            .dir("/repo")
            .file("/repo/electron/dist/main.js", "")
            .file(
                "/repo/node_modules/electron/path.txt",
                "Electron.app/Contents/MacOS/Electron",
            );
        assert_eq!(
            app_command(Some(Path::new("/repo")), None, None, &files),
            Some(AppCommand {
                program: PathBuf::from(
                    "/repo/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
                ),
                args: vec![OsString::from("/repo/electron/dist/main.js")],
            })
        );
        // A folder that is not a checkout, and a checkout with no Electron, are not apps.
        let bare = Fake::default().dir("/repo");
        assert_eq!(
            app_command(Some(Path::new("/repo")), None, None, &bare),
            None
        );
        let no_electron = Fake::default()
            .dir("/repo")
            .file("/repo/electron/dist/main.js", "");
        assert_eq!(
            app_command(Some(Path::new("/repo")), None, None, &no_electron),
            None
        );
    }

    /// Render finds the app that draws: a `.app` folder means its executable.
    #[test]
    fn a_mac_bundle_means_its_executable() {
        let files = Fake::default().dir("/Applications/TimeToUnfix.app").file(
            "/Applications/TimeToUnfix.app/Contents/MacOS/TimeToUnfix",
            "",
        );
        assert_eq!(
            app_command(
                None,
                Some(Path::new("/Applications/TimeToUnfix.app")),
                None,
                &files
            ),
            Some(plain(
                "/Applications/TimeToUnfix.app/Contents/MacOS/TimeToUnfix"
            ))
        );
    }
}
