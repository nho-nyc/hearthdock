//! System status. Windows are polled by the UI only while something displays the data.
use crate::state::{lock, AppState};
use hearth_core::monitor::Snapshot;
use hearth_platform::{Battery, MediaAction, MediaState, NetworkStatus, Volume};
use std::time::{Duration, Instant};
use tauri::{AppHandle, State, WebviewWindow};

/// Several widgets may ask at once; they share one sample so rates stay meaningful.
const SHARE_WINDOW: Duration = Duration::from_millis(900);

#[tauri::command(async)]
pub fn system_snapshot(state: State<'_, AppState>) -> Snapshot {
    let mut guard = lock(&state.monitor);
    let (monitor, cache) = &mut *guard;
    if let Some((at, snapshot)) = cache {
        if at.elapsed() < SHARE_WINDOW {
            return snapshot.clone();
        }
    }
    let snapshot = monitor.sample();
    *cache = Some((Instant::now(), snapshot.clone()));
    snapshot
}

#[tauri::command(async)]
pub fn battery() -> Battery {
    hearth_platform::battery()
}

#[tauri::command(async)]
pub fn volume() -> Result<Volume, String> {
    hearth_platform::volume()
}

#[tauri::command(async)]
pub fn set_volume(level: Option<f32>, muted: Option<bool>) -> Result<(), String> {
    hearth_platform::set_volume(level, muted)
}

#[tauri::command(async)]
pub fn network_status() -> Result<NetworkStatus, String> {
    hearth_platform::network_status()
}

#[tauri::command(async)]
pub fn media_state() -> Result<Option<MediaState>, String> {
    hearth_platform::media_state()
}

#[tauri::command(async)]
pub fn media_control(action: String) -> Result<bool, String> {
    let action = match action.as_str() {
        "toggle" => MediaAction::Toggle,
        "next" => MediaAction::Next,
        "previous" => MediaAction::Previous,
        _ => return Err("unknown media action".into()),
    };
    hearth_platform::media_control(action)
}

#[tauri::command(async)]
pub fn visualizer_subscribe(app: AppHandle, window: WebviewWindow, active: bool) {
    if active {
        crate::visualizer::subscribe(&app, window.label());
    } else {
        crate::visualizer::unsubscribe(&app, window.label());
    }
}
