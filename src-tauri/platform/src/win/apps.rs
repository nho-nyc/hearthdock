//! Application discovery through the shell's virtual Applications folder, which
//! covers both classic desktop programs and packaged (Store) apps.
use super::com::{error, take_string, Com};
use hearth_core::apps::{tidy, AppEntry};
use windows::core::Interface;
use windows::Win32::Storage::EnhancedStorage::PKEY_Link_TargetParsingPath;
use windows::Win32::UI::Shell::{
    BHID_EnumItems, FOLDERID_AppsFolder, IEnumShellItems, IShellItem, IShellItem2,
    SHGetKnownFolderItem, KF_FLAG_DEFAULT, SIGDN_NORMALDISPLAY, SIGDN_PARENTRELATIVEPARSING,
};

pub fn list_apps() -> Result<Vec<AppEntry>, String> {
    let _com = Com::init();
    // SAFETY: plain COM calls; every returned string is freed by `take_string`.
    unsafe {
        let folder: IShellItem = SHGetKnownFolderItem(&FOLDERID_AppsFolder, KF_FLAG_DEFAULT, None)
            .map_err(|e| error("open Applications folder", e))?;
        let items: IEnumShellItems = folder
            .BindToHandler(None, &BHID_EnumItems)
            .map_err(|e| error("enumerate applications", e))?;

        let mut found = Vec::new();
        loop {
            let mut slot: [Option<IShellItem>; 1] = [None];
            let mut fetched = 0u32;
            if items.Next(&mut slot, Some(&mut fetched)).is_err() || fetched == 0 {
                break;
            }
            let Some(item) = slot[0].take() else { break };
            let (Ok(name), Ok(id)) = (
                item.GetDisplayName(SIGDN_NORMALDISPLAY),
                item.GetDisplayName(SIGDN_PARENTRELATIVEPARSING),
            ) else {
                continue;
            };
            let exe = item
                .cast::<IShellItem2>()
                .ok()
                .and_then(|i| i.GetString(&PKEY_Link_TargetParsingPath).ok())
                .map(take_string)
                .filter(|p| p.to_ascii_lowercase().ends_with(".exe"));
            found.push((take_string(name), take_string(id), exe));
        }
        Ok(tidy(found))
    }
}
