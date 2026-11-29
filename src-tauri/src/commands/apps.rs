//! Application catalog, launching and dock pins.
use crate::state::{lock, AppState};
use hearth_core::apps::AppEntry;
use hearth_core::config::{is_network_path, Config, Pin, MAX_PINS};
use hearth_core::paths::{display_path, is_runnable, resolve_within};
use hearth_platform::RunningApp;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

const ICON_SIZE: i32 = 96;
const MAX_CACHED_ICONS: usize = 600;

fn scan(app: &AppHandle) {
    let state = app.state::<AppState>();
    let _one_at_a_time = lock(&state.scan_lock);
    let result = hearth_platform::list_apps();
    {
        let mut catalog = lock(&state.catalog);
        catalog.scanned = true;
        match result {
            Ok(apps) => {
                log::info!("found {} applications", apps.len());
                catalog.apps = Arc::new(apps);
                catalog.error = None;
            }
            Err(e) => {
                log::error!("application scan failed: {e}");
                catalog.error = Some(e);
            }
        }
    }
    let _ = app.emit("apps-changed", ());
}

pub fn scan_in_background(app: AppHandle) {
    std::thread::spawn(move || scan(&app));
}

#[derive(Serialize)]
pub struct AppList {
    apps: Vec<AppEntry>,
    scanning: bool,
    error: Option<String>,
}

/// Returns immediately with what is known; `apps-changed` follows a finished scan.
#[tauri::command]
pub fn list_apps(app: AppHandle, state: State<'_, AppState>, refresh: bool) -> AppList {
    let catalog = lock(&state.catalog);
    if refresh {
        scan_in_background(app);
    }
    AppList {
        apps: catalog.apps.as_ref().clone(),
        scanning: refresh || !catalog.scanned,
        error: catalog.error.clone(),
    }
}

fn find_app(state: &AppState, id: &str) -> Result<AppEntry, String> {
    lock(&state.catalog)
        .apps
        .iter()
        .find(|a| a.id == id)
        .cloned()
        .ok_or_else(|| "that application is not installed (try rescanning)".into())
}

fn cached_icon(
    state: &AppState,
    key: String,
    render: impl FnOnce() -> Result<String, String>,
) -> Option<String> {
    if let Some(hit) = lock(&state.icons).get(&key) {
        return Some(hit.clone());
    }
    let icon = render().map_err(|e| log::debug!("icon {key}: {e}")).ok()?;
    let mut icons = lock(&state.icons);
    if icons.len() >= MAX_CACHED_ICONS {
        icons.clear();
    }
    icons.insert(key, icon.clone());
    Some(icon)
}

#[tauri::command(async)]
pub fn app_icon(state: State<'_, AppState>, id: String) -> Option<String> {
    find_app(&state, &id).ok()?;
    cached_icon(&state, format!("app:{id}"), || {
        hearth_platform::app_icon(&id, ICON_SIZE)
    })
}

fn launch(app: &AppHandle, state: &AppState, id: &str) -> Result<(), String> {
    // Only ids discovered by our own scan are ever passed to the shell.
    find_app(state, id)?;
    hearth_platform::launch_app(id)?;
    state.mutate(app, |config| {
        let recent = &mut config.launcher.recent;
        recent.retain(|r| r != id);
        recent.insert(0, id.to_string());
        Ok(())
    })?;
    Ok(())
}

#[tauri::command(async)]
pub fn launch_app(app: AppHandle, state: State<'_, AppState>, id: String) -> Result<(), String> {
    launch(&app, &state, &id)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Running {
    /// Catalog id when the window could be matched to an installed application.
    app_id: Option<String>,
    title: String,
    windows: u32,
}

fn matches(entry: &AppEntry, running: &RunningApp) -> bool {
    let aumid = running
        .aumid
        .as_deref()
        .is_some_and(|a| a.eq_ignore_ascii_case(&entry.id));
    let exe = match (&entry.exe, &running.exe) {
        (Some(a), Some(b)) => a.eq_ignore_ascii_case(b),
        _ => false,
    };
    aumid || exe
}

fn match_catalog<'a>(apps: &'a [AppEntry], running: &RunningApp) -> Option<&'a AppEntry> {
    // An exact application id is more specific than a shared executable path.
    apps.iter()
        .find(|e| {
            running
                .aumid
                .as_deref()
                .is_some_and(|a| a.eq_ignore_ascii_case(&e.id))
        })
        .or_else(|| apps.iter().find(|e| matches(e, running)))
}

#[tauri::command(async)]
pub fn running_apps(state: State<'_, AppState>) -> Vec<Running> {
    let apps = lock(&state.catalog).apps.clone();
    hearth_platform::running_apps()
        .into_iter()
        .map(|r| Running {
            app_id: match_catalog(&apps, &r).map(|e| e.id.clone()),
            title: r.title,
            windows: r.windows,
        })
        .collect()
}

/// Focus the application's window if it is running, otherwise launch it.
#[tauri::command(async)]
pub fn activate_app(app: AppHandle, state: State<'_, AppState>, id: String) -> Result<(), String> {
    let entry = find_app(&state, &id)?;
    let window = hearth_platform::running_apps()
        .into_iter()
        .find(|r| matches(&entry, r));
    match window {
        Some(w) if hearth_platform::activate_window(w.handle) => Ok(()),
        _ => launch(&app, &state, &id),
    }
}

fn add_path_pin(app: &AppHandle, state: &AppState, path: &Path) -> Result<Config, String> {
    if is_network_path(&display_path(path)) {
        return Err("network locations cannot be pinned".into());
    }
    let kind = if path.is_dir() { "folder" } else { "file" };
    let label = path
        .file_stem()
        .or_else(|| path.file_name())
        .map_or_else(|| display_path(path), |n| n.to_string_lossy().into_owned());
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    state.mutate(app, |config| {
        if config.dock.pins.len() >= MAX_PINS {
            return Err("the dock is full".into());
        }
        let target = display_path(path);
        if !config.dock.pins.iter().any(|p| p.target == target) {
            config.dock.pins.push(Pin {
                id: format!("pin-{stamp:x}"),
                kind: kind.into(),
                target,
                label: label.clone(),
            });
        }
        Ok(())
    })
}

/// Pin something chosen in a native dialog.
#[tauri::command(async)]
pub fn pin_path(
    app: AppHandle,
    state: State<'_, AppState>,
    folder: bool,
) -> Result<Config, String> {
    let dialog = app.dialog().file();
    let choice = if folder {
        dialog.blocking_pick_folder()
    } else {
        dialog.blocking_pick_file()
    };
    match choice {
        Some(choice) => {
            let path: PathBuf = choice.into_path().map_err(|e| e.to_string())?;
            add_path_pin(&app, &state, &path)
        }
        None => Ok(state.config()),
    }
}

/// Pin an item shown in quick access; it must be inside the allowed folders.
#[tauri::command(async)]
pub fn pin_file(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<Config, String> {
    let real = resolve_within(Path::new(&path), &super::files::roots(&app))?;
    add_path_pin(&app, &state, &PathBuf::from(display_path(&real)))
}

fn find_pin(state: &AppState, pin_id: &str) -> Result<Pin, String> {
    state
        .config()
        .dock
        .pins
        .into_iter()
        .find(|p| p.id == pin_id)
        .ok_or_else(|| "that pin no longer exists".into())
}

#[tauri::command(async)]
pub fn pin_icon(state: State<'_, AppState>, pin_id: String) -> Option<String> {
    // App pins hold an application id, not a path; they use `app_icon`.
    let pin = find_pin(&state, &pin_id).ok().filter(|p| p.kind != "app")?;
    cached_icon(&state, format!("path:{}", pin.target), || {
        hearth_platform::path_icon(Path::new(&pin.target), ICON_SIZE)
    })
}

#[tauri::command(async)]
pub fn open_pin(app: AppHandle, state: State<'_, AppState>, pin_id: String) -> Result<(), String> {
    let pin = find_pin(&state, &pin_id)?;
    if pin.kind == "app" {
        return launch(&app, &state, &pin.target);
    }
    let path = Path::new(&pin.target);
    if !path.exists() {
        return Err("the pinned item has been moved or deleted".into());
    }
    // An imported settings file must not turn a dock click into running a script.
    // Desktop shortcuts are the one runnable kind users expect to pin.
    if !path.is_dir() && is_runnable(path) && !super::files::is_desktop_shortcut(&app, path) {
        return Err(
            "Hearthdock does not run programs or scripts from pins. Pin the installed app instead."
                .into(),
        );
    }
    hearth_platform::open_path(path)
}
