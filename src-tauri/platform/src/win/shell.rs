//! Launching and opening through the Windows shell. Callers validate targets first.
use super::com::{error, wide, Com};
use hearth_core::paths::display_path;
use std::path::Path;
use windows::core::{w, PCWSTR};
use windows::Win32::System::Com::CoTaskMemFree;
use windows::Win32::UI::Shell::Common::ITEMIDLIST;
use windows::Win32::UI::Shell::{SHOpenFolderAndSelectItems, SHParseDisplayName, ShellExecuteW};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

fn execute(target: &str) -> Result<(), String> {
    let _com = Com::init();
    let target = wide(target);
    // SAFETY: `target` outlives the call; no parameters are passed to the program.
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &target,
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };
    let code = result.0 as isize;
    if code > 32 {
        Ok(())
    } else {
        Err(format!("Windows could not open the item (code {code})"))
    }
}

pub fn launch_app(id: &str) -> Result<(), String> {
    execute(&format!(r"shell:AppsFolder\{id}"))
}

pub fn open_path(path: &Path) -> Result<(), String> {
    execute(&display_path(path))
}

pub fn open_settings_page(uri: &str) -> Result<(), String> {
    if !uri.starts_with("ms-settings:") {
        return Err("not a Windows Settings address".into());
    }
    execute(uri)
}

pub fn reveal_path(path: &Path) -> Result<(), String> {
    let _com = Com::init();
    let name = wide(&display_path(path));
    // SAFETY: the item list returned by SHParseDisplayName is freed after use.
    unsafe {
        let mut list: *mut ITEMIDLIST = std::ptr::null_mut();
        SHParseDisplayName(&name, None, &mut list, 0, None).map_err(|e| error("find item", e))?;
        let shown = SHOpenFolderAndSelectItems(list, None, 0);
        CoTaskMemFree(Some(list as *const _));
        shown.map_err(|e| error("show in Explorer", e))
    }
}
