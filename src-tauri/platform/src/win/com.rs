//! Per-call COM initialisation and small string helpers.
use windows::core::{HSTRING, PWSTR};
use windows::Win32::System::Com::{
    CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
};

/// Keeps COM initialised on the current thread for as long as it lives.
pub struct Com {
    owned: bool,
}

impl Com {
    pub fn init() -> Self {
        // SAFETY: balanced by CoUninitialize in Drop when this call succeeded.
        let result =
            unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) };
        // RPC_E_CHANGED_MODE: the thread already has COM in another mode, which is usable.
        Self {
            owned: result.is_ok(),
        }
    }
}

impl Drop for Com {
    fn drop(&mut self) {
        if self.owned {
            // SAFETY: matches the successful CoInitializeEx above.
            unsafe { CoUninitialize() };
        }
    }
}

/// Copy a COM-allocated string and free it.
pub fn take_string(raw: PWSTR) -> String {
    if raw.is_null() {
        return String::new();
    }
    // SAFETY: `raw` is a NUL-terminated string allocated with CoTaskMemAlloc.
    unsafe {
        let text = String::from_utf16_lossy(raw.as_wide());
        CoTaskMemFree(Some(raw.0 as *const _));
        text
    }
}

pub fn wide(text: &str) -> HSTRING {
    HSTRING::from(text)
}

pub fn error(context: &str, e: windows::core::Error) -> String {
    format!("{context}: {e}")
}
