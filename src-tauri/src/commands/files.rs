//! Read-only quick access, restricted to the user's standard folders.
use hearth_core::files::{self, FileEntry, SearchLimits, SearchResult};
use hearth_core::paths::{display_path, is_runnable, resolve_within};
use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Serialize)]
pub struct Root {
    name: &'static str,
    path: String,
}

fn named_roots(app: &AppHandle) -> Vec<(&'static str, PathBuf)> {
    let paths = app.path();
    [
        ("Desktop", paths.desktop_dir()),
        ("Documents", paths.document_dir()),
        ("Downloads", paths.download_dir()),
        ("Pictures", paths.picture_dir()),
        ("Music", paths.audio_dir()),
        ("Videos", paths.video_dir()),
    ]
    .into_iter()
    .filter_map(|(name, path)| path.ok().filter(|p| p.is_dir()).map(|p| (name, p)))
    .collect()
}

pub fn roots(app: &AppHandle) -> Vec<PathBuf> {
    named_roots(app).into_iter().map(|(_, p)| p).collect()
}

pub fn is_desktop_shortcut(app: &AppHandle, path: &Path) -> bool {
    let is_link = path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("lnk"));
    is_link
        && app
            .path()
            .desktop_dir()
            .is_ok_and(|desktop| resolve_within(path, &[desktop]).is_ok())
}

#[tauri::command(async)]
pub fn file_roots(app: AppHandle) -> Vec<Root> {
    named_roots(&app)
        .into_iter()
        .map(|(name, path)| Root {
            name,
            path: display_path(&path),
        })
        .collect()
}

#[tauri::command(async)]
pub fn list_folder(app: AppHandle, path: String) -> Result<Vec<FileEntry>, String> {
    let real = resolve_within(Path::new(&path), &roots(&app))?;
    files::list_dir(&real).map_err(|e| format!("could not read folder: {e}"))
}

#[tauri::command(async)]
pub fn search_files(app: AppHandle, query: String) -> SearchResult {
    let query: String = query.chars().take(128).collect();
    files::search(&roots(&app), &query, SearchLimits::default())
}

/// Windows keeps a shortcut in the Recent folder for each recently opened item.
#[tauri::command(async)]
pub fn recent_files(app: AppHandle) -> Vec<FileEntry> {
    let Some(folder) = recent_folder(&app) else {
        return Vec::new();
    };
    let mut entries = files::list_dir(&folder).unwrap_or_default();
    entries.retain(|e| !e.is_dir && e.name.to_ascii_lowercase().ends_with(".lnk"));
    entries.sort_by_key(|e| std::cmp::Reverse(e.modified));
    entries.truncate(30);
    entries
}

fn recent_folder(app: &AppHandle) -> Option<PathBuf> {
    let data = app.path().data_dir().ok()?;
    Some(data.join("Microsoft").join("Windows").join("Recent")).filter(|p| p.is_dir())
}

#[tauri::command(async)]
pub fn preview_file(app: AppHandle, path: String) -> Result<Option<String>, String> {
    let real = resolve_within(Path::new(&path), &roots(&app))?;
    files::text_preview(&real).map_err(|e| format!("could not preview: {e}"))
}

#[tauri::command(async)]
pub fn open_file(app: AppHandle, path: String) -> Result<(), String> {
    let requested = Path::new(&path);
    // Recent-item shortcuts live outside the user folders but are opened as shortcuts.
    let is_recent = recent_folder(&app).is_some_and(|folder| {
        requested
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("lnk"))
            && resolve_within(requested, &[folder]).is_ok()
    });
    if is_recent {
        return hearth_platform::open_path(requested);
    }
    let real = resolve_within(requested, &roots(&app))?;
    if !real.is_dir() && is_runnable(&real) && !is_desktop_shortcut(&app, &real) {
        return Err(
            "For safety, programs and scripts are not run from here. Use “Show in Explorer”."
                .into(),
        );
    }
    hearth_platform::open_path(&real)
}

#[tauri::command(async)]
pub fn reveal_file(app: AppHandle, path: String) -> Result<(), String> {
    let real = resolve_within(Path::new(&path), &roots(&app))?;
    hearth_platform::reveal_path(&real)
}
