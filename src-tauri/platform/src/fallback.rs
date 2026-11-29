//! Non-Windows builds exist only so the app shell can be checked during development.
use crate::types::*;
use hearth_core::apps::AppEntry;
use std::path::Path;
use std::sync::atomic::AtomicBool;

const UNSUPPORTED: &str = "this feature is only available on Windows";

pub fn list_apps() -> Result<Vec<AppEntry>, String> {
    Err(UNSUPPORTED.into())
}
pub fn app_icon(_id: &str, _size: i32) -> Result<String, String> {
    Err(UNSUPPORTED.into())
}
pub fn path_icon(_path: &Path, _size: i32) -> Result<String, String> {
    Err(UNSUPPORTED.into())
}
pub fn launch_app(_id: &str) -> Result<(), String> {
    Err(UNSUPPORTED.into())
}
pub fn open_path(_path: &Path) -> Result<(), String> {
    Err(UNSUPPORTED.into())
}
pub fn open_settings_page(_uri: &str) -> Result<(), String> {
    Err(UNSUPPORTED.into())
}
pub fn reveal_path(_path: &Path) -> Result<(), String> {
    Err(UNSUPPORTED.into())
}
pub fn running_apps() -> Vec<RunningApp> {
    Vec::new()
}
pub fn activate_window(_handle: isize) -> bool {
    false
}
pub fn battery() -> Battery {
    Battery::default()
}
pub fn volume() -> Result<Volume, String> {
    Err(UNSUPPORTED.into())
}
pub fn set_volume(_level: Option<f32>, _muted: Option<bool>) -> Result<(), String> {
    Err(UNSUPPORTED.into())
}
pub fn network_status() -> Result<NetworkStatus, String> {
    Err(UNSUPPORTED.into())
}
pub fn media_state() -> Result<Option<MediaState>, String> {
    Ok(None)
}
pub fn media_control(_action: MediaAction) -> Result<bool, String> {
    Err(UNSUPPORTED.into())
}
pub fn capture_loopback(
    _stop: &AtomicBool,
    _on_samples: impl FnMut(&[f32], u32),
) -> Result<(), String> {
    Err(UNSUPPORTED.into())
}
