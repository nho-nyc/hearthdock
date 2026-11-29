use crate::state::AppState;
use hearth_core::config::{Config, Widget, MAX_WIDGETS, WIDGET_KINDS};
use serde_json::Value;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

const MAX_IMPORT_BYTES: u64 = 2 * 1024 * 1024;

#[tauri::command]
pub fn get_config(state: State<'_, AppState>) -> Config {
    state.config()
}

/// Folder and file pins can only be created through a native picker or quick access,
/// so a patch from a webview may reorder or remove them but never invent one.
fn reject_new_path_pins(before: &Config, after: &Config) -> Result<(), String> {
    let invented = after.dock.pins.iter().filter(|p| p.kind != "app").any(|p| {
        !before
            .dock
            .pins
            .iter()
            .any(|old| old.kind == p.kind && old.target == p.target)
    });
    if invented {
        Err("folder and file pins must be added with the file picker".into())
    } else {
        Ok(())
    }
}

#[tauri::command(async)]
pub fn update_config(
    app: AppHandle,
    state: State<'_, AppState>,
    patch: Value,
) -> Result<Config, String> {
    state.mutate(&app, |config| {
        let next = config.patched(&patch)?;
        reject_new_path_pins(config, &next)?;
        *config = next;
        Ok(())
    })
}

#[tauri::command(async)]
pub fn reset_config(app: AppHandle, state: State<'_, AppState>) -> Result<Config, String> {
    state.mutate(&app, |config| {
        *config = Config::initial();
        config.general.onboarded = true;
        Ok(())
    })
}

/// The path comes from a native dialog, never from the webview.
#[tauri::command(async)]
pub fn export_config(app: AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    let Some(choice) = app
        .dialog()
        .file()
        .add_filter("Hearthdock settings", &["json"])
        .set_file_name("hearthdock-settings.json")
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = choice.into_path().map_err(|e| e.to_string())?;
    let text = serde_json::to_string_pretty(&state.config()).map_err(|e| e.to_string())?;
    std::fs::write(path, text).map_err(|e| format!("could not export: {e}"))?;
    Ok(true)
}

#[tauri::command(async)]
pub fn import_config(app: AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    let Some(choice) = app
        .dialog()
        .file()
        .add_filter("Hearthdock settings", &["json"])
        .blocking_pick_file()
    else {
        return Ok(false);
    };
    let path = choice.into_path().map_err(|e| e.to_string())?;
    let size = std::fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if size > MAX_IMPORT_BYTES {
        return Err("that file is too large to be a settings export".into());
    }
    let text = std::fs::read_to_string(path).map_err(|e| format!("could not read: {e}"))?;
    let imported = Config::parse(&text)?;
    state.mutate(&app, |config| {
        *config = imported;
        Ok(())
    })?;
    Ok(true)
}

fn default_size(kind: &str) -> (u32, u32) {
    match kind {
        "clock" => (280, 150),
        "calendar" => (300, 290),
        "system" => (300, 250),
        "battery" => (220, 130),
        "notes" => (300, 240),
        "todo" => (300, 300),
        "countdown" => (280, 170),
        "media" => (340, 150),
        _ => (360, 180),
    }
}

#[tauri::command(async)]
pub fn add_widget(
    app: AppHandle,
    state: State<'_, AppState>,
    kind: String,
) -> Result<Config, String> {
    if !WIDGET_KINDS.contains(&kind.as_str()) {
        return Err("unknown widget type".into());
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    state.mutate(&app, |config| {
        let count = config.widgets.instances.len();
        if count >= MAX_WIDGETS {
            return Err(format!("you can have at most {MAX_WIDGETS} widgets"));
        }
        let (width, height) = default_size(&kind);
        let offset = 80 + 32 * count as i32;
        config.widgets.instances.push(Widget {
            id: format!("{kind}-{stamp:x}"),
            kind: kind.clone(),
            x: offset,
            y: offset,
            width,
            height,
            ..Default::default()
        });
        Ok(())
    })
}

/// Merge a patch into one widget, so two widgets saving at once cannot clobber each other.
#[tauri::command(async)]
pub fn update_widget(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    patch: Value,
) -> Result<Config, String> {
    let Value::Object(patch) = patch else {
        return Err("patch must be a JSON object".into());
    };
    state.mutate(&app, |config| {
        let widget = config
            .widgets
            .instances
            .iter_mut()
            .find(|w| w.id == id)
            .ok_or("that widget no longer exists")?;
        let mut value = serde_json::to_value(&*widget).map_err(|e| e.to_string())?;
        for (key, new) in patch {
            match key.as_str() {
                "id" | "kind" => return Err("widget identity cannot change".into()),
                // Replaced whole so that keys can be removed.
                _ => value[key] = new,
            }
        }
        let next: Widget = serde_json::from_value(value).map_err(|e| e.to_string())?;
        let bytes = serde_json::to_vec(&next.config)
            .map_err(|e| e.to_string())?
            .len();
        if bytes > hearth_core::config::MAX_WIDGET_CONFIG_BYTES {
            return Err("this widget is full; remove some content".into());
        }
        *widget = next;
        Ok(())
    })
}

#[tauri::command(async)]
pub fn remove_widget(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<Config, String> {
    state.mutate(&app, |config| {
        config.widgets.instances.retain(|w| w.id != id);
        Ok(())
    })
}
