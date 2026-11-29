//! Windows, startup behaviour and diagnostics.
use crate::state::{lock, AppState};
use crate::windows::{open_surface, place_panel, Surface};
use hearth_core::store::LoadOutcome;
use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};
use tauri_plugin_autostart::ManagerExt;

#[tauri::command]
pub fn show_surface(app: AppHandle, name: String) -> Result<(), String> {
    let surface = Surface::parse(&name).ok_or("unknown window")?;
    open_surface(&app, surface);
    Ok(())
}

#[tauri::command]
pub fn hide_window(window: WebviewWindow) -> Result<(), String> {
    if window.label() == "launcher" {
        window.hide().map_err(|e| e.to_string())
    } else {
        window.close().map_err(|e| e.to_string())
    }
}

/// The dock, top bar and island size their windows to their content.
#[tauri::command(async)]
pub fn set_panel_size(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, AppState>,
    width: f64,
    height: f64,
) -> Result<(), String> {
    if !width.is_finite() || !height.is_finite() {
        return Err("invalid size".into());
    }
    let size = (width.clamp(1.0, 8000.0), height.clamp(1.0, 4000.0));
    lock(&state.panel_sizes).insert(window.label().to_string(), size);
    place_panel(&app, &window);
    Ok(())
}

#[tauri::command(async)]
pub fn open_windows_settings(page: String) -> Result<(), String> {
    let uri = match page.as_str() {
        "network" => "ms-settings:network-status",
        "sound" => "ms-settings:sound",
        "battery" => "ms-settings:batterysaver",
        "notifications" => "ms-settings:notifications",
        "display" => "ms-settings:display",
        "startup" => "ms-settings:startupapps",
        _ => return Err("unknown settings page".into()),
    };
    hearth_platform::open_settings_page(uri)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    version: String,
    platform: &'static str,
    config_dir: String,
    monitors: Vec<String>,
    hotkey_error: Option<String>,
    /// Set when the previous configuration could not be read.
    config_warning: Option<&'static str>,
}

#[tauri::command(async)]
pub fn app_info(app: AppHandle, state: State<'_, AppState>) -> AppInfo {
    AppInfo {
        version: app.package_info().version.to_string(),
        platform: std::env::consts::OS,
        config_dir: state.config_dir.to_string_lossy().into_owned(),
        monitors: app
            .available_monitors()
            .map(|all| all.iter().filter_map(|m| m.name().cloned()).collect())
            .unwrap_or_default(),
        hotkey_error: lock(&state.hotkey_error).clone(),
        config_warning: match state.load_outcome {
            LoadOutcome::RecoveredFromBackup => {
                Some("Your settings file was damaged, so the last backup was restored.")
            }
            LoadOutcome::ResetAfterCorruption => {
                Some("Your settings file was damaged and has been reset. A copy was kept.")
            }
            _ => None,
        },
    }
}

#[tauri::command(async)]
pub fn get_autostart(app: AppHandle) -> Result<bool, String> {
    app.autolaunch().is_enabled().map_err(|e| e.to_string())
}

/// Startup is off until the user turns it on here.
#[tauri::command(async)]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    let manager = app.autolaunch();
    let result = if enabled {
        manager.enable()
    } else {
        manager.disable()
    };
    result.map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn open_log_folder(app: AppHandle) -> Result<(), String> {
    use tauri::Manager;
    let folder = app.path().app_log_dir().map_err(|e| e.to_string())?;
    hearth_platform::open_path(&folder)
}

#[tauri::command]
pub fn frontend_ready(window: WebviewWindow, state: State<'_, AppState>) {
    log::info!("window ready: {}", window.label());
    lock(&state.ready_windows).insert(window.label().to_string());
    lock(&state.ready_after_ms)
        .entry(window.label().to_string())
        .or_insert(state.started.elapsed().as_millis() as u64);
}

#[tauri::command]
pub fn report_frontend_error(window: WebviewWindow, state: State<'_, AppState>, message: String) {
    let message: String = message.chars().take(500).collect();
    log::error!("ui error in {}: {message}", window.label());
    let mut errors = lock(&state.frontend_errors);
    if errors.len() < 20 {
        errors.push(format!("{}: {message}", window.label()));
    }
}

#[tauri::command]
pub fn quit(app: AppHandle) {
    app.exit(0);
}
