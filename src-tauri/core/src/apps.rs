//! Installed-application records and the rules that tidy the raw OS list.
use serde::Serialize;
use std::collections::HashSet;

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppEntry {
    /// The shell's parsing name inside `shell:AppsFolder`.
    pub id: String,
    pub name: String,
    pub category: String,
    /// Executable path when the shell reports one; used to match running windows.
    pub exe: Option<String>,
}

/// Keyword rules, checked in order. A heuristic: users can override per app.
const CATEGORIES: &[(&str, &[&str])] = &[
    (
        "Development",
        &[
            "visual studio",
            "code",
            "terminal",
            "powershell",
            "git",
            "python",
            "node",
            "docker",
            "intellij",
            "pycharm",
            "android studio",
            "command prompt",
            "wsl",
            "postman",
            "sublime",
        ],
    ),
    (
        "Games",
        &[
            "steam",
            "epic games",
            "xbox",
            "game",
            "minecraft",
            "battle.net",
            "gog galaxy",
            "solitaire",
        ],
    ),
    (
        "Internet",
        &[
            "edge", "chrome", "firefox", "browser", "brave", "opera", "mail", "outlook", "discord",
            "slack", "teams", "zoom", "telegram", "whatsapp", "skype",
        ],
    ),
    (
        "Media",
        &[
            "spotify",
            "music",
            "vlc",
            "media",
            "video",
            "photos",
            "camera",
            "obs",
            "audacity",
            "player",
            "clipchamp",
        ],
    ),
    (
        "Creative",
        &[
            "paint",
            "photoshop",
            "illustrator",
            "gimp",
            "blender",
            "figma",
            "inkscape",
            "krita",
            "premiere",
        ],
    ),
    (
        "Productivity",
        &[
            "word",
            "excel",
            "powerpoint",
            "onenote",
            "office",
            "notepad",
            "calendar",
            "notion",
            "obsidian",
            "acrobat",
            "reader",
            "to do",
            "sticky notes",
            "calculator",
        ],
    ),
    (
        "System",
        &[
            "settings",
            "control panel",
            "explorer",
            "task manager",
            "registry",
            "disk",
            "defender",
            "security",
            "services",
            "event viewer",
            "device",
            "system",
            "snipping",
            "administrative",
            "tools",
        ],
    ),
];

/// True when `needle` appears in `name` bounded by non-alphanumerics.
fn contains_word(name: &str, needle: &str) -> bool {
    name.match_indices(needle).any(|(start, found)| {
        let before = name[..start].chars().next_back();
        let after = name[start + found.len()..].chars().next();
        !before.is_some_and(char::is_alphanumeric) && !after.is_some_and(char::is_alphanumeric)
    })
}

pub fn categorize(name: &str) -> &'static str {
    let lower = name.to_lowercase();
    CATEGORIES
        .iter()
        .find(|(_, words)| words.iter().any(|w| contains_word(&lower, w)))
        .map_or("Other", |(category, _)| category)
}

/// Drop entries that are not really applications (uninstallers, links to docs or sites).
pub fn is_noise(name: &str, id: &str) -> bool {
    let name = name.to_lowercase();
    let id = id.to_lowercase();
    name.starts_with("uninstall")
        || name.ends_with(" uninstall")
        || id.starts_with("http://")
        || id.starts_with("https://")
        || [".url", ".txt", ".pdf", ".chm", ".htm", ".html"]
            .iter()
            .any(|s| id.ends_with(s))
}

pub fn tidy(raw: Vec<(String, String, Option<String>)>) -> Vec<AppEntry> {
    let mut seen = HashSet::new();
    let mut apps: Vec<AppEntry> = raw
        .into_iter()
        .filter(|(name, id, _)| !name.trim().is_empty() && !id.is_empty() && !is_noise(name, id))
        .filter(|(_, id, _)| seen.insert(id.to_lowercase()))
        .map(|(name, id, exe)| AppEntry {
            category: categorize(&name).to_string(),
            name: name.trim().to_string(),
            id,
            exe,
        })
        .collect();
    apps.sort_by_key(|a| a.name.to_lowercase());
    apps
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn categorizes_on_whole_words() {
        assert_eq!(categorize("Visual Studio Code"), "Development");
        assert_eq!(categorize("Microsoft Edge"), "Internet");
        assert_eq!(categorize("Word"), "Productivity");
        assert_eq!(categorize("Wordfinder"), "Other");
        assert_eq!(categorize("Barcode Maker"), "Other");
    }

    #[test]
    fn tidy_removes_noise_and_duplicates_and_sorts() {
        let raw = |n: &str, i: &str| (n.to_string(), i.to_string(), None);
        let apps = tidy(vec![
            raw("zed", "zed.app"),
            raw("Uninstall Zed", "zed.uninstall"),
            raw("Website", "https://example.com"),
            raw("Manual", r"C:\x\manual.pdf"),
            raw("Alpha", "alpha"),
            raw("Alpha copy", "ALPHA"),
            raw(" ", "blank"),
        ]);
        let names: Vec<_> = apps.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(names, ["Alpha", "zed"]);
    }
}
