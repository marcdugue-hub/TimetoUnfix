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
    let value = flag.or(env).or(beside)?;
    command_for(value, files)
}

/// The executable of the app a binary ships in (design D3, point 1), from the path of the binary
/// in the folder `bin/` of the resources of the app; `windows` for a Windows package.
pub(crate) fn beside_binary(exe: &Path, windows: bool) -> Option<PathBuf> {
    // `…/bin/ttufx` → the resources folder `R`, two levels up.
    let resources = exe.parent()?.parent()?;
    let app = resources.parent()?;
    if resources.ends_with("Contents/Resources") {
        return Some(app.join("MacOS/TimeToUnfix"));
    }
    Some(app.join(if windows {
        "TimeToUnfix.exe"
    } else {
        "TimeToUnfix"
    }))
}

/// The command of one value (design D3, point 2): a checkout starts the Electron of that checkout
/// on its shell, a `.app` folder its executable, a file is started as it is.
fn command_for(value: &Path, files: &dyn Files) -> Option<AppCommand> {
    if files.is_file(value) {
        return Some(AppCommand {
            program: value.to_path_buf(),
            args: Vec::new(),
        });
    }
    if !files.is_dir(value) {
        return None;
    }
    let shell = value.join("apps/desktop/dist/main.js");
    if files.is_file(&shell) {
        let relative = files.read(&value.join("node_modules/electron/path.txt"))?;
        let relative = relative.trim();
        if relative.is_empty() {
            return None;
        }
        return Some(AppCommand {
            program: value.join("node_modules/electron/dist").join(relative),
            args: vec![shell.into_os_string()],
        });
    }
    if value.extension().is_some_and(|e| e == "app") {
        let executable = value.join("Contents/MacOS/TimeToUnfix");
        if files.is_file(&executable) {
            return Some(AppCommand {
                program: executable,
                args: Vec::new(),
            });
        }
    }
    None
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
            .file("/repo/apps/desktop/dist/main.js", "")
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
                args: vec![OsString::from("/repo/apps/desktop/dist/main.js")],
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
            .file("/repo/apps/desktop/dist/main.js", "");
        assert_eq!(
            app_command(Some(Path::new("/repo")), None, None, &no_electron),
            None
        );
    }

    /// Render finds the app that draws › The app beside the binary is found
    #[test]
    fn the_app_beside_the_binary_is_found() {
        assert_eq!(
            beside_binary(
                Path::new("/Applications/TimeToUnfix.app/Contents/Resources/bin/ttufx"),
                false
            ),
            Some(PathBuf::from(
                "/Applications/TimeToUnfix.app/Contents/MacOS/TimeToUnfix"
            ))
        );
        assert_eq!(
            beside_binary(
                Path::new("/Users/me/AppData/Local/Programs/TimeToUnfix/resources/bin/ttufx.exe"),
                true
            ),
            Some(PathBuf::from(
                "/Users/me/AppData/Local/Programs/TimeToUnfix/TimeToUnfix.exe"
            ))
        );
        assert_eq!(
            beside_binary(Path::new("/opt/TimeToUnfix/resources/bin/ttufx"), false),
            Some(PathBuf::from("/opt/TimeToUnfix/TimeToUnfix"))
        );
        // The derived path goes through the existence check of the lookup.
        let files = Fake::default().file("/opt/TimeToUnfix/TimeToUnfix", "");
        let beside = beside_binary(Path::new("/opt/TimeToUnfix/resources/bin/ttufx"), false);
        assert_eq!(
            app_command(None, None, beside.as_deref(), &files),
            Some(plain("/opt/TimeToUnfix/TimeToUnfix"))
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
