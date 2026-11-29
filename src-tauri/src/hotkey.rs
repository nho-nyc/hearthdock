//! The single global shortcut that toggles the launcher.
use crate::state::{lock, AppState};
use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub fn plugin() -> TauriPlugin<Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                crate::windows::toggle_launcher(app);
            }
        })
        .build()
}

/// Register the configured shortcut off the calling thread. A conflict with another
/// program is reported in Settings instead of failing.
pub fn apply(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        let state = app.state::<AppState>();
        let wanted = state.config().launcher.hotkey;
        let shortcuts = app.global_shortcut();
        if let Err(e) = shortcuts.unregister_all() {
            log::warn!("could not release shortcuts: {e}");
        }
        let error = if wanted == "none" {
            None
        } else {
            shortcuts.register(wanted.as_str()).err().map(|e| {
                log::warn!("shortcut {wanted} unavailable: {e}");
                format!("{wanted} could not be registered. Another program may be using it.")
            })
        };
        *lock(&state.hotkey_error) = error;
    });
}
