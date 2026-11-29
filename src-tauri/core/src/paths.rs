//! Filesystem access rules.
use std::path::{Path, PathBuf};

/// Extensions that run code when "opened". Quick access reveals these instead.
const RUNNABLE: &[&str] = &[
    "appref-ms",
    "application",
    "bat",
    "chm",
    "cmd",
    "com",
    "cpl",
    "exe",
    "gadget",
    "hta",
    "inf",
    "jar",
    "js",
    "jse",
    "lnk",
    "msc",
    "msi",
    "msp",
    "mst",
    "pif",
    "ps1",
    "ps1xml",
    "psc1",
    "psd1",
    "psm1",
    "py",
    "pyw",
    "reg",
    "scf",
    "scr",
    "settingcontent-ms",
    "sh",
    "url",
    "vb",
    "vbe",
    "vbs",
    "website",
    "ws",
    "wsc",
    "wsf",
    "wsh",
];

pub fn is_runnable(path: &Path) -> bool {
    // Windows ignores trailing dots and spaces, so "a.exe. " still runs.
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let trimmed = name.trim_end_matches(['.', ' ']);
    match trimmed.rsplit_once('.') {
        Some((_, ext)) => RUNNABLE.contains(&ext.to_ascii_lowercase().as_str()),
        None => false,
    }
}

/// Resolve `path` (following links and `..`) and require it to be inside one of `roots`.
pub fn resolve_within(path: &Path, roots: &[PathBuf]) -> Result<PathBuf, String> {
    if !path.is_absolute() {
        return Err("path must be absolute".into());
    }
    let real = path
        .canonicalize()
        .map_err(|e| format!("cannot open path: {e}"))?;
    let inside = roots
        .iter()
        .filter_map(|root| root.canonicalize().ok())
        .any(|root| real.starts_with(root));
    if inside {
        Ok(real)
    } else {
        Err("path is outside the folders Hearthdock can access".into())
    }
}

/// Remove the `\\?\` prefix `canonicalize` adds on Windows; the shell rejects it.
pub fn display_path(path: &Path) -> String {
    let text = path.to_string_lossy();
    if let Some(unc) = text.strip_prefix(r"\\?\UNC\") {
        return format!(r"\\{unc}");
    }
    text.strip_prefix(r"\\?\").unwrap_or(&text).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_runnable_files_including_windows_tricks() {
        for name in [
            "a.exe",
            "a.EXE",
            "a.ps1",
            "a.lnk",
            "a.exe.",
            "a.bat  ",
            "photo.jpg.scr",
        ] {
            assert!(is_runnable(Path::new(name)), "{name}");
        }
        for name in ["a.txt", "a.pdf", "exe", "a.png"] {
            assert!(!is_runnable(Path::new(name)), "{name}");
        }
    }

    #[test]
    fn rejects_traversal_and_relative_paths() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("root");
        std::fs::create_dir_all(root.join("sub")).unwrap();
        std::fs::write(dir.path().join("secret.txt"), "x").unwrap();
        let roots = vec![root.clone()];
        assert!(resolve_within(&root.join("sub"), &roots).is_ok());
        assert!(resolve_within(&root.join("sub/../../secret.txt"), &roots).is_err());
        assert!(resolve_within(Path::new("sub"), &roots).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn rejects_links_that_escape() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("root");
        std::fs::create_dir_all(&root).unwrap();
        std::os::unix::fs::symlink(dir.path(), root.join("out")).unwrap();
        assert!(resolve_within(&root.join("out"), &[root]).is_err());
    }

    #[test]
    fn strips_verbatim_prefixes() {
        assert_eq!(display_path(Path::new(r"\\?\C:\Users")), r"C:\Users");
        assert_eq!(
            display_path(Path::new(r"\\?\UNC\srv\share")),
            r"\\srv\share"
        );
    }
}
