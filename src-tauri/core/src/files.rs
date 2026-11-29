//! Read-only directory listing, name search and text preview.
use crate::paths::{display_path, is_runnable};
use serde::Serialize;
use std::collections::VecDeque;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant, UNIX_EPOCH};

pub const MAX_ENTRIES: usize = 1000;
const PREVIEW_BYTES: u64 = 8 * 1024;

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub runnable: bool,
    pub size: u64,
    /// Seconds since the Unix epoch.
    pub modified: u64,
}

fn entry(path: &Path) -> Option<FileEntry> {
    let name = path.file_name()?.to_string_lossy().into_owned();
    if name.starts_with('.') || name.eq_ignore_ascii_case("desktop.ini") {
        return None;
    }
    // `symlink_metadata` so listings never follow a link out of the allowed folders.
    let meta = fs::symlink_metadata(path).ok()?;
    if meta.file_type().is_symlink() {
        return None;
    }
    let modified = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_secs());
    Some(FileEntry {
        name,
        path: display_path(path),
        is_dir: meta.is_dir(),
        runnable: !meta.is_dir() && is_runnable(path),
        size: if meta.is_dir() { 0 } else { meta.len() },
        modified,
    })
}

/// Folders first, then case-insensitive by name.
pub fn list_dir(dir: &Path) -> std::io::Result<Vec<FileEntry>> {
    let mut entries: Vec<FileEntry> = fs::read_dir(dir)?
        .filter_map(Result::ok)
        .filter_map(|e| entry(&e.path()))
        .take(MAX_ENTRIES)
        .collect();
    entries.sort_by_key(|e| (!e.is_dir, e.name.to_lowercase()));
    Ok(entries)
}

#[derive(Clone, Copy)]
pub struct SearchLimits {
    pub max_results: usize,
    pub max_visited: usize,
    pub max_depth: usize,
    pub time_budget: Duration,
}

impl Default for SearchLimits {
    fn default() -> Self {
        Self {
            max_results: 100,
            max_visited: 30_000,
            max_depth: 6,
            time_budget: Duration::from_millis(1500),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct SearchResult {
    pub entries: Vec<FileEntry>,
    /// True when a limit stopped the walk early.
    pub truncated: bool,
}

/// Bounded breadth-first search by file name, so shallow matches come first.
pub fn search(roots: &[PathBuf], query: &str, limits: SearchLimits) -> SearchResult {
    let needle = query.trim().to_lowercase();
    let mut result = SearchResult {
        entries: Vec::new(),
        truncated: false,
    };
    if needle.chars().count() < 2 {
        return result;
    }
    let started = Instant::now();
    let mut visited = 0;
    let mut queue: VecDeque<(PathBuf, usize)> = roots.iter().map(|r| (r.clone(), 0)).collect();
    while let Some((dir, depth)) = queue.pop_front() {
        let Ok(children) = fs::read_dir(&dir) else {
            continue;
        };
        for child in children.filter_map(Result::ok) {
            visited += 1;
            if visited > limits.max_visited
                || result.entries.len() >= limits.max_results
                || started.elapsed() > limits.time_budget
            {
                result.truncated = true;
                return result;
            }
            let path = child.path();
            let Some(found) = entry(&path) else { continue };
            if found.is_dir && depth < limits.max_depth && found.name != "node_modules" {
                queue.push_back((path, depth + 1));
            }
            if found.name.to_lowercase().contains(&needle) {
                result.entries.push(found);
            }
        }
    }
    result
}

/// First few KiB of a UTF-8 text file, or `None` for binary content.
pub fn text_preview(path: &Path) -> std::io::Result<Option<String>> {
    if !fs::metadata(path)?.is_file() {
        return Ok(None);
    }
    let mut bytes = Vec::new();
    fs::File::open(path)?
        .take(PREVIEW_BYTES)
        .read_to_end(&mut bytes)?;
    if bytes.contains(&0) {
        return Ok(None);
    }
    Ok(match std::str::from_utf8(&bytes) {
        Ok(text) => Some(text.to_string()),
        // The cut may split a multi-byte character at the very end.
        Err(e) if e.error_len().is_none() => {
            Some(String::from_utf8_lossy(&bytes[..e.valid_up_to()]).into_owned())
        }
        Err(_) => None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        fs::create_dir_all(dir.path().join("zeta/inner")).unwrap();
        fs::write(dir.path().join("alpha.txt"), "hello").unwrap();
        fs::write(dir.path().join("zeta/inner/report-final.txt"), "x").unwrap();
        fs::write(dir.path().join(".hidden"), "x").unwrap();
        fs::write(dir.path().join("blob.bin"), [0u8, 1, 2]).unwrap();
        dir
    }

    #[test]
    fn lists_folders_first_and_skips_hidden() {
        let dir = fixture();
        let names: Vec<_> = list_dir(dir.path())
            .unwrap()
            .into_iter()
            .map(|e| e.name)
            .collect();
        assert_eq!(names, ["zeta", "alpha.txt", "blob.bin"]);
    }

    #[test]
    fn search_is_recursive_and_case_insensitive() {
        let dir = fixture();
        let found = search(&[dir.path().into()], "REPORT", SearchLimits::default());
        assert_eq!(found.entries.len(), 1);
        assert!(!found.truncated);
    }

    #[test]
    fn search_respects_limits_and_short_queries() {
        let dir = fixture();
        let limits = SearchLimits {
            max_visited: 1,
            ..Default::default()
        };
        assert!(search(&[dir.path().into()], "report", limits).truncated);
        assert!(search(&[dir.path().into()], "a", SearchLimits::default())
            .entries
            .is_empty());
    }

    #[test]
    fn previews_text_but_not_binary() {
        let dir = fixture();
        assert_eq!(
            text_preview(&dir.path().join("alpha.txt"))
                .unwrap()
                .as_deref(),
            Some("hello")
        );
        assert_eq!(text_preview(&dir.path().join("blob.bin")).unwrap(), None);
    }

    #[test]
    fn preview_survives_a_split_multibyte_character() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("long.txt");
        fs::write(&path, format!("a{}", "é".repeat(5000))).unwrap();
        assert!(text_preview(&path).unwrap().unwrap().starts_with("aé"));
    }
}
