//! Opt-in end-to-end check used by CI. Set `HEARTHDOCK_SMOKE_REPORT` to a file path:
//! the app opens the requested surfaces, writes what actually happened, then exits.
use crate::state::{lock, AppState};
use crate::windows::{open_surface, Surface};
use std::time::Duration;
use tauri::{AppHandle, Manager};

pub fn start(app: AppHandle) {
    let Some(path) = std::env::var_os("HEARTHDOCK_SMOKE_REPORT") else {
        return;
    };
    let seconds = std::env::var("HEARTHDOCK_SMOKE_SECONDS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(25u64)
        .clamp(5, 300);
    let surfaces = std::env::var("HEARTHDOCK_SMOKE_OPEN").unwrap_or_default();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(4));
        for surface in surfaces.split(',').filter_map(Surface::parse) {
            open_surface(&app, surface);
        }
        std::thread::sleep(Duration::from_secs(seconds));
        let state = app.state::<AppState>();
        let mut windows: Vec<String> = app.webview_windows().into_keys().collect();
        windows.sort();
        let mut ready: Vec<String> = lock(&state.ready_windows).iter().cloned().collect();
        ready.sort();
        let (apps, scan_error) = {
            let catalog = lock(&state.catalog);
            (catalog.apps.len(), catalog.error.clone())
        };
        let report = serde_json::json!({
            "windows": windows,
            "ready": ready,
            "readyAfterMs": *lock(&state.ready_after_ms),
            "apps": apps,
            "scanError": scan_error,
            "iconsCached": lock(&state.icons).len(),
            "frontendErrors": *lock(&state.frontend_errors),
        });
        if let Err(e) = std::fs::write(&path, report.to_string()) {
            log::error!("could not write smoke report: {e}");
        }
        app.exit(0);
    });
}
