//! The persisted configuration schema, its defaults and validation.
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::BTreeMap;

pub const SCHEMA_VERSION: u32 = 1;
pub const MAX_WIDGETS: usize = 12;
pub const MAX_PINS: usize = 40;
pub const MAX_RECENT: usize = 12;
pub const MAX_WIDGET_CONFIG_BYTES: usize = 64 * 1024;
pub const WIDGET_KINDS: [&str; 9] = [
    "clock",
    "calendar",
    "system",
    "battery",
    "notes",
    "todo",
    "countdown",
    "media",
    "visualizer",
];

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Config {
    pub version: u32,
    pub general: General,
    pub appearance: Appearance,
    pub dock: Dock,
    pub topbar: Topbar,
    pub launcher: Launcher,
    pub widgets: Widgets,
    pub island: Island,
    pub visualizer: Visualizer,
    pub performance: Performance,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct General {
    pub onboarded: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Appearance {
    pub mode: String,
    pub theme: String,
    /// Empty means "use the theme's accent".
    pub accent: String,
    pub transparency: f64,
    pub animation: f64,
}

impl Default for Appearance {
    fn default() -> Self {
        Self {
            mode: "dark".into(),
            theme: "ember".into(),
            accent: String::new(),
            transparency: 0.16,
            animation: 1.0,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Pin {
    pub id: String,
    /// "app", "folder" or "file".
    pub kind: String,
    /// Application id for apps, filesystem path otherwise.
    pub target: String,
    pub label: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Dock {
    pub enabled: bool,
    pub position: String,
    pub icon_size: u32,
    pub spacing: u32,
    pub magnification: bool,
    pub magnification_scale: f64,
    pub auto_hide: bool,
    pub show_running: bool,
    pub style: String,
    /// Monitor name; empty means the primary monitor.
    pub monitor: String,
    pub pins: Vec<Pin>,
}

impl Default for Dock {
    fn default() -> Self {
        Self {
            enabled: true,
            position: "bottom".into(),
            icon_size: 46,
            spacing: 8,
            magnification: true,
            magnification_scale: 1.35,
            auto_hide: false,
            show_running: true,
            style: "glass".into(),
            monitor: String::new(),
            pins: Vec::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Topbar {
    pub enabled: bool,
    pub position: String,
    pub show_clock: bool,
    pub show_date: bool,
    pub show_battery: bool,
    pub show_network: bool,
    pub show_volume: bool,
    pub show_media: bool,
    pub clock24h: bool,
    pub monitor: String,
}

impl Default for Topbar {
    fn default() -> Self {
        Self {
            enabled: false,
            position: "top".into(),
            show_clock: true,
            show_date: true,
            show_battery: true,
            show_network: true,
            show_volume: true,
            show_media: true,
            clock24h: true,
            monitor: String::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Launcher {
    pub layout: String,
    pub hotkey: String,
    pub favorites: Vec<String>,
    pub recent: Vec<String>,
    pub category_overrides: BTreeMap<String, String>,
}

impl Default for Launcher {
    fn default() -> Self {
        Self {
            layout: "grid".into(),
            hotkey: "Alt+Space".into(),
            favorites: Vec::new(),
            recent: Vec::new(),
            category_overrides: BTreeMap::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Widget {
    pub id: String,
    pub kind: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub visible: bool,
    pub locked: bool,
    /// "glass", "solid" or "clear".
    pub background: String,
    pub config: Map<String, Value>,
}

impl Default for Widget {
    fn default() -> Self {
        Self {
            id: String::new(),
            kind: String::new(),
            x: 80,
            y: 80,
            width: 260,
            height: 180,
            visible: true,
            locked: false,
            background: "glass".into(),
            config: Map::new(),
        }
    }
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Widgets {
    pub instances: Vec<Widget>,
    /// Saved arrangements, keyed by the name the user gave them.
    pub layouts: BTreeMap<String, Vec<Widget>>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Island {
    pub enabled: bool,
    pub show_media: bool,
    pub show_timers: bool,
    pub battery_alerts: bool,
    pub hide_when_idle: bool,
    pub expand_on_hover: bool,
}

impl Default for Island {
    fn default() -> Self {
        Self {
            enabled: true,
            show_media: true,
            show_timers: true,
            battery_alerts: true,
            hide_when_idle: false,
            expand_on_hover: true,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Visualizer {
    pub mode: String,
    pub sensitivity: f64,
    pub color: String,
    pub bar_count: u32,
    pub smoothing: f64,
}

impl Default for Visualizer {
    fn default() -> Self {
        Self {
            mode: "bars".into(),
            sensitivity: 1.0,
            color: String::new(),
            bar_count: 32,
            smoothing: 0.65,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Performance {
    pub monitor_interval_ms: u32,
    pub visualizer_fps: u32,
    pub pause_visualizer_on_battery: bool,
}

impl Default for Performance {
    fn default() -> Self {
        Self {
            monitor_interval_ms: 2000,
            visualizer_fps: 30,
            pause_visualizer_on_battery: true,
        }
    }
}

fn one_of(value: &mut String, allowed: &[&str]) {
    if !allowed.contains(&value.as_str()) {
        *value = allowed[0].to_string();
    }
}

fn clamp_f(value: &mut f64, min: f64, max: f64, fallback: f64) {
    if !value.is_finite() {
        *value = fallback;
    }
    *value = value.clamp(min, max);
}

fn truncate(value: &mut String, max_chars: usize) {
    if let Some((index, _)) = value.char_indices().nth(max_chars) {
        value.truncate(index);
    }
}

/// `#rrggbb` or empty. Anything else could be injected into CSS, so it is dropped.
fn hex_color(value: &mut String) {
    let ok = value.len() == 7
        && value.starts_with('#')
        && value[1..].chars().all(|c| c.is_ascii_hexdigit());
    if !ok {
        value.clear();
    }
}

/// UNC and device paths. Merely reading an icon from one can make Windows send the
/// user's credentials to that server, so an imported file must not be able to add them.
pub fn is_network_path(path: &str) -> bool {
    let mut chars = path.chars();
    matches!(
        (chars.next(), chars.next()),
        (Some('\\' | '/'), Some('\\' | '/'))
    )
}

pub fn is_valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn dedupe_cap(list: &mut Vec<String>, cap: usize) {
    let mut seen = std::collections::HashSet::new();
    list.retain(|item| !item.is_empty() && item.len() <= 1024 && seen.insert(item.clone()));
    list.truncate(cap);
}

fn sanitize_widgets(list: &mut Vec<Widget>) {
    let mut seen = std::collections::HashSet::new();
    list.retain(|w| {
        is_valid_id(&w.id) && WIDGET_KINDS.contains(&w.kind.as_str()) && seen.insert(w.id.clone())
    });
    list.truncate(MAX_WIDGETS);
    for w in list {
        w.width = w.width.clamp(160, 900);
        w.height = w.height.clamp(110, 900);
        w.x = w.x.clamp(-32_000, 32_000);
        w.y = w.y.clamp(-32_000, 32_000);
        one_of(&mut w.background, &["glass", "solid", "clear"]);
        let size = serde_json::to_vec(&w.config).map_or(usize::MAX, |v| v.len());
        if size > MAX_WIDGET_CONFIG_BYTES {
            w.config = Map::new();
        }
    }
}

impl Config {
    /// First-run configuration.
    pub fn initial() -> Self {
        let mut config = Config {
            version: SCHEMA_VERSION,
            ..Default::default()
        };
        config.widgets.instances.push(Widget {
            id: "welcome-clock".into(),
            kind: "clock".into(),
            width: 280,
            height: 150,
            ..Default::default()
        });
        config
    }

    /// Force every field into its supported range. Never fails.
    pub fn sanitize(&mut self) {
        self.version = SCHEMA_VERSION;

        let a = &mut self.appearance;
        one_of(&mut a.mode, &["dark", "light", "system"]);
        one_of(&mut a.theme, &["ember", "tide", "moss", "dusk", "graphite"]);
        hex_color(&mut a.accent);
        clamp_f(&mut a.transparency, 0.0, 0.6, 0.16);
        clamp_f(&mut a.animation, 0.0, 1.5, 1.0);

        let d = &mut self.dock;
        one_of(&mut d.position, &["bottom", "top", "left", "right"]);
        one_of(&mut d.style, &["glass", "solid", "clear"]);
        d.icon_size = d.icon_size.clamp(28, 80);
        d.spacing = d.spacing.min(24);
        clamp_f(&mut d.magnification_scale, 1.0, 1.8, 1.35);
        truncate(&mut d.monitor, 128);
        let mut seen = std::collections::HashSet::new();
        d.pins.retain(|p| {
            is_valid_id(&p.id)
                && ["app", "folder", "file"].contains(&p.kind.as_str())
                && !p.target.is_empty()
                && (p.kind == "app" || !is_network_path(&p.target))
                && p.target.len() <= 1024
                && seen.insert(p.id.clone())
        });
        d.pins.truncate(MAX_PINS);
        d.pins.iter_mut().for_each(|p| truncate(&mut p.label, 80));

        let t = &mut self.topbar;
        one_of(&mut t.position, &["top", "bottom"]);
        truncate(&mut t.monitor, 128);

        let l = &mut self.launcher;
        one_of(&mut l.layout, &["grid", "list"]);
        one_of(
            &mut l.hotkey,
            &["Alt+Space", "Ctrl+Alt+Space", "Ctrl+Shift+Space", "none"],
        );
        dedupe_cap(&mut l.favorites, 100);
        dedupe_cap(&mut l.recent, MAX_RECENT);

        sanitize_widgets(&mut self.widgets.instances);
        while self.widgets.layouts.len() > 10 {
            self.widgets.layouts.pop_last();
        }
        self.widgets.layouts.values_mut().for_each(sanitize_widgets);

        let v = &mut self.visualizer;
        one_of(
            &mut v.mode,
            &["bars", "wave", "circular", "minimal", "spectrum"],
        );
        clamp_f(&mut v.sensitivity, 0.2, 4.0, 1.0);
        clamp_f(&mut v.smoothing, 0.0, 0.95, 0.65);
        v.bar_count = v.bar_count.clamp(8, 64);
        hex_color(&mut v.color);

        let p = &mut self.performance;
        p.monitor_interval_ms = p.monitor_interval_ms.clamp(1000, 10_000);
        p.visualizer_fps = p.visualizer_fps.clamp(10, 60);
    }

    /// Apply an RFC 7386 JSON merge patch, then validate the result.
    pub fn patched(&self, patch: &Value) -> Result<Config, String> {
        if !patch.is_object() {
            return Err("patch must be a JSON object".into());
        }
        let mut value = serde_json::to_value(self).map_err(|e| e.to_string())?;
        merge_patch(&mut value, patch);
        let mut next: Config = serde_json::from_value(value).map_err(|e| e.to_string())?;
        next.sanitize();
        Ok(next)
    }

    /// Parse an imported or stored document. Unknown fields are ignored.
    pub fn parse(text: &str) -> Result<Config, String> {
        let value: Value = serde_json::from_str(text).map_err(|e| e.to_string())?;
        let version = value
            .get("version")
            .and_then(Value::as_u64)
            .ok_or("not a Hearthdock configuration (missing version)")?;
        if version > u64::from(SCHEMA_VERSION) {
            return Err(format!(
                "configuration version {version} is newer than this app"
            ));
        }
        let mut config: Config = serde_json::from_value(value).map_err(|e| e.to_string())?;
        config.sanitize();
        Ok(config)
    }
}

fn merge_patch(target: &mut Value, patch: &Value) {
    let Value::Object(patch_map) = patch else {
        *target = patch.clone();
        return;
    };
    if !target.is_object() {
        *target = Value::Object(Map::new());
    }
    let map = target.as_object_mut().expect("object ensured above");
    for (key, value) in patch_map {
        if value.is_null() {
            map.remove(key);
        } else {
            merge_patch(map.entry(key.clone()).or_insert(Value::Null), value);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn initial_config_is_already_sane() {
        let mut copy = Config::initial();
        copy.sanitize();
        assert_eq!(copy, Config::initial());
    }

    #[test]
    fn patch_changes_only_named_fields() {
        let next = Config::initial()
            .patched(&json!({"dock": {"iconSize": 60}}))
            .unwrap();
        assert_eq!(next.dock.icon_size, 60);
        assert_eq!(next.dock.position, "bottom");
    }

    #[test]
    fn out_of_range_values_are_clamped() {
        let next = Config::initial()
            .patched(&json!({
                "dock": {"iconSize": 9000, "position": "middle"},
                "appearance": {"accent": "red; } body {", "transparency": 5.0},
                "performance": {"monitorIntervalMs": 1}
            }))
            .unwrap();
        assert_eq!(next.dock.icon_size, 80);
        assert_eq!(next.dock.position, "bottom");
        assert_eq!(next.appearance.accent, "");
        assert_eq!(next.appearance.transparency, 0.6);
        assert_eq!(next.performance.monitor_interval_ms, 1000);
    }

    #[test]
    fn wrong_types_are_rejected() {
        assert!(Config::initial()
            .patched(&json!({"dock": {"iconSize": "big"}}))
            .is_err());
        assert!(Config::initial().patched(&json!([1])).is_err());
    }

    #[test]
    fn null_resets_a_field_to_default() {
        let changed = Config::initial()
            .patched(&json!({"dock": {"iconSize": 70}}))
            .unwrap();
        let reset = changed
            .patched(&json!({"dock": {"iconSize": null}}))
            .unwrap();
        assert_eq!(reset.dock.icon_size, 46);
    }

    #[test]
    fn invalid_and_duplicate_widgets_are_dropped() {
        let next = Config::initial()
            .patched(&json!({"widgets": {"instances": [
                {"id": "a", "kind": "clock"},
                {"id": "a", "kind": "notes"},
                {"id": "../x", "kind": "clock"},
                {"id": "b", "kind": "nope"}
            ]}}))
            .unwrap();
        assert_eq!(next.widgets.instances.len(), 1);
    }

    #[test]
    fn network_and_device_path_pins_are_dropped() {
        let pins: Vec<_> = [
            r"\\server\share",
            "//server/share",
            r"\\?\UNC\s\x",
            r"\/s/x",
            r"C:\ok",
        ]
        .iter()
        .enumerate()
        .map(|(i, t)| json!({"id": format!("p{i}"), "kind": "folder", "target": t, "label": "x"}))
        .collect();
        let next = Config::initial()
            .patched(&json!({"dock": {"pins": pins}}))
            .unwrap();
        assert_eq!(next.dock.pins.len(), 1);
        assert_eq!(next.dock.pins[0].target, r"C:\ok");
    }

    #[test]
    fn parse_requires_a_supported_version() {
        assert!(Config::parse("{}").is_err());
        assert!(Config::parse(r#"{"version": 99}"#).is_err());
        assert!(Config::parse(r#"{"version": 1}"#).is_ok());
    }

    /// The TypeScript side is checked against this file, so the two schemas cannot drift.
    #[test]
    fn default_fixture_matches_the_schema() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../src/test/default-config.json"
        );
        let current = serde_json::to_string_pretty(&Config::initial()).unwrap() + "\n";
        if std::env::var_os("UPDATE_FIXTURES").is_some() {
            std::fs::write(path, &current).unwrap();
        }
        let stored = std::fs::read_to_string(path)
            .unwrap_or_default()
            .replace("\r\n", "\n");
        assert_eq!(stored, current, "run with UPDATE_FIXTURES=1 to refresh");
    }
}
