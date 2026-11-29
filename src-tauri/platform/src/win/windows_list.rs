//! Top-level windows that would appear on the taskbar, grouped per application.
use super::com::{take_string, Com};
use crate::types::RunningApp;
use windows::core::{BOOL, PWSTR};
use windows::Win32::Foundation::{CloseHandle, ERROR_SUCCESS, HWND, LPARAM};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED};
use windows::Win32::Storage::EnhancedStorage::PKEY_AppUserModel_ID;
use windows::Win32::Storage::Packaging::Appx::GetApplicationUserModelId;
use windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc;
use windows::Win32::System::Threading::{
    GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Shell::PropertiesSystem::{IPropertyStore, SHGetPropertyStoreForWindow};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetWindow, GetWindowLongW, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
    IsWindowVisible, SetForegroundWindow, ShowWindow, GWL_EXSTYLE, GW_OWNER, SW_RESTORE,
    WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

unsafe extern "system" fn collect(window: HWND, state: LPARAM) -> BOOL {
    // SAFETY: `state` is the Vec pointer passed to EnumWindows below, which is synchronous.
    let list = &mut *(state.0 as *mut Vec<HWND>);
    list.push(window);
    true.into()
}

unsafe fn is_taskbar_window(window: HWND) -> bool {
    if !IsWindowVisible(window).as_bool() {
        return false;
    }
    let style = GetWindowLongW(window, GWL_EXSTYLE) as u32;
    if style & WS_EX_TOOLWINDOW.0 != 0 {
        return false;
    }
    let owned = GetWindow(window, GW_OWNER).is_ok_and(|o| !o.is_invalid());
    if owned && style & WS_EX_APPWINDOW.0 == 0 {
        return false;
    }
    // Suspended Store apps and windows on other virtual desktops are "cloaked".
    let mut cloaked = 0u32;
    let _ = DwmGetWindowAttribute(
        window,
        DWMWA_CLOAKED,
        &mut cloaked as *mut _ as *mut _,
        std::mem::size_of::<u32>() as u32,
    );
    cloaked == 0
}

unsafe fn window_aumid(window: HWND) -> Option<String> {
    let store: IPropertyStore = SHGetPropertyStoreForWindow(window).ok()?;
    let value = store.GetValue(&PKEY_AppUserModel_ID).ok()?;
    let text = take_string(PropVariantToStringAlloc(&value).ok()?);
    (!text.is_empty()).then_some(text)
}

unsafe fn process_info(pid: u32) -> (Option<String>, Option<String>) {
    let Ok(process) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
        // Elevated processes cannot be inspected without elevation; that is fine.
        return (None, None);
    };
    let mut buffer = [0u16; 1024];
    let mut length = buffer.len() as u32;
    let exe = QueryFullProcessImageNameW(
        process,
        PROCESS_NAME_WIN32,
        PWSTR(buffer.as_mut_ptr()),
        &mut length,
    )
    .ok()
    .map(|_| String::from_utf16_lossy(&buffer[..length as usize]));

    let mut id = [0u16; 512];
    let mut id_length = id.len() as u32;
    let aumid = (GetApplicationUserModelId(process, &mut id_length, Some(PWSTR(id.as_mut_ptr())))
        == ERROR_SUCCESS
        && id_length > 1)
        .then(|| String::from_utf16_lossy(&id[..id_length as usize - 1]));
    let _ = CloseHandle(process);
    (exe, aumid)
}

pub fn running_apps() -> Vec<RunningApp> {
    let _com = Com::init();
    let mut handles: Vec<HWND> = Vec::new();
    let mut apps: Vec<RunningApp> = Vec::new();
    // SAFETY: the callback only touches `handles`, which outlives the enumeration.
    unsafe {
        let _ = EnumWindows(Some(collect), LPARAM(&mut handles as *mut _ as isize));
        let own = GetCurrentProcessId();
        for window in handles {
            if !is_taskbar_window(window) {
                continue;
            }
            let mut title = [0u16; 256];
            let length = GetWindowTextW(window, &mut title);
            if length <= 0 {
                continue;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(window, Some(&mut pid));
            if pid == 0 || pid == own {
                continue;
            }
            let (exe, process_aumid) = process_info(pid);
            let aumid = window_aumid(window).or(process_aumid);
            // EnumWindows runs front to back, so the first window seen is the front-most.
            let existing = apps.iter_mut().find(|a| a.aumid == aumid && a.exe == exe);
            match existing {
                Some(app) => app.windows += 1,
                None => apps.push(RunningApp {
                    aumid,
                    exe,
                    title: String::from_utf16_lossy(&title[..length as usize]),
                    windows: 1,
                    handle: window.0 as isize,
                }),
            }
        }
    }
    apps
}

/// Bring a window forward. Windows may refuse if the caller is not in the foreground.
pub fn activate_window(handle: isize) -> bool {
    let window = HWND(handle as *mut _);
    // SAFETY: stale handles make these calls fail harmlessly.
    unsafe {
        if IsIconic(window).as_bool() {
            let _ = ShowWindow(window, SW_RESTORE);
        }
        SetForegroundWindow(window).as_bool()
    }
}
