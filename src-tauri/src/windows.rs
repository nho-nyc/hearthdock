//! Creates, places and removes windows so they match the configuration.
use crate::state::{lock, AppState};
use hearth_core::config::{Config, Widget};
use hearth_core::layout::{anchor, rescue, Edge, Rect};
use std::collections::HashSet;
use std::sync::mpsc;
use std::time::Duration;
use tauri::{
    AppHandle, Emitter, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, Window, WindowEvent,
};

const WIDGET_PREFIX: &str = "widget-";

#[derive(Clone, Copy, Debug)]
pub enum Surface {
    Launcher,
    Settings,
    Files,
}

impl Surface {
    pub fn parse(name: &str) -> Option<Self> {
        match name {
            "launcher" => Some(Self::Launcher),
            "settings" => Some(Self::Settings),
            "files" => Some(Self::Files),
            _ => None,
        }
    }

    fn label(self) -> &'static str {
        match self {
            Self::Launcher => "launcher",
            Self::Settings => "settings",
            Self::Files => "files",
        }
    }
}

/// Window creation happens on one worker thread. Creating windows directly inside
/// synchronous event handlers can deadlock WebView2.
pub fn start_sync_worker(app: AppHandle) {
    let (sender, inbox) = mpsc::channel::<()>();
    *lock(&app.state::<AppState>().sync_requests) = Some(sender.clone());
    std::thread::spawn(move || {
        while inbox.recv().is_ok() {
            while inbox.recv_timeout(Duration::from_millis(40)).is_ok() {}
            sync(&app, &app.state::<AppState>().config());
        }
    });
    let _ = sender.send(());
}

fn panel(app: &AppHandle, label: &str, width: f64, height: f64) -> tauri::Result<WebviewWindow> {
    WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App(format!("index.html?view={label}").into()),
    )
    .title(format!("Hearthdock {label}"))
    .inner_size(width, height)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .resizable(false)
    .maximizable(false)
    .minimizable(false)
    .skip_taskbar(true)
    .focused(false)
    // Tauri's native file-drop handler would swallow the HTML drag events used to reorder.
    .disable_drag_drop_handler()
    .visible(false)
    .build()
}

fn ensure_panel(app: &AppHandle, label: &str, wanted: bool, size: (f64, f64)) {
    match (app.get_webview_window(label), wanted) {
        (None, true) => match panel(app, label, size.0, size.1) {
            Ok(window) => {
                let _ = window.set_always_on_top(true);
                place_panel(app, &window);
                let _ = window.show();
            }
            Err(e) => log::error!("could not create {label}: {e}"),
        },
        (Some(window), true) => place_panel(app, &window),
        (Some(window), false) => {
            lock(&app.state::<AppState>().panel_sizes).remove(label);
            let _ = window.destroy();
        }
        (None, false) => {}
    }
}

fn work_area(monitor: &Monitor) -> Rect {
    let area = monitor.work_area();
    Rect {
        x: area.position.x,
        y: area.position.y,
        width: area.size.width as i32,
        height: area.size.height as i32,
    }
}

fn chosen_monitor(app: &AppHandle, name: &str) -> Option<Monitor> {
    let named = app.available_monitors().ok().and_then(|all| {
        all.into_iter()
            .find(|m| m.name().is_some_and(|n| n == name))
    });
    named.or_else(|| app.primary_monitor().ok().flatten())
}

/// Position the dock, top bar or island according to settings and its content size.
pub fn place_panel(app: &AppHandle, window: &WebviewWindow) {
    let config = app.state::<AppState>().config();
    let label = window.label();
    let (monitor_name, edge, margin) = match label {
        "dock" => (
            config.dock.monitor.as_str(),
            Edge::parse(&config.dock.position),
            6.0,
        ),
        "topbar" => (
            config.topbar.monitor.as_str(),
            Edge::parse(&config.topbar.position),
            0.0,
        ),
        // The island sits under a top-positioned bar rather than covering it.
        "island" => {
            let offset = if config.topbar.enabled && config.topbar.position == "top" {
                40.0
            } else {
                8.0
            };
            (config.topbar.monitor.as_str(), Edge::Top, offset)
        }
        _ => return,
    };
    let Some(monitor) = chosen_monitor(app, monitor_name) else {
        return;
    };
    let scale = monitor.scale_factor();
    let area = work_area(&monitor);
    let reported = lock(&app.state::<AppState>().panel_sizes)
        .get(label)
        .copied();
    let (mut width, height) = reported.unwrap_or_else(|| default_panel_size(label));
    if label == "topbar" {
        width = f64::from(area.width) / scale;
    }
    let placed = anchor(
        area,
        (width * scale).round() as i32,
        (height * scale).round() as i32,
        edge,
        (margin * scale).round() as i32,
    );
    let size = PhysicalSize::new(placed.width as u32, placed.height as u32);
    let position = PhysicalPosition::new(placed.x, placed.y);
    let _ = window.set_size(size);
    let _ = window.set_position(position);
}

fn default_panel_size(label: &str) -> (f64, f64) {
    match label {
        "dock" => (420.0, 76.0),
        "island" => (190.0, 40.0),
        _ => (800.0, 36.0),
    }
}

fn sync_widgets(app: &AppHandle, config: &Config) {
    let wanted: HashSet<String> = config
        .widgets
        .instances
        .iter()
        .filter(|w| w.visible)
        .map(|w| format!("{WIDGET_PREFIX}{}", w.id))
        .collect();
    for (label, window) in app.webview_windows() {
        if label.starts_with(WIDGET_PREFIX) && !wanted.contains(&label) {
            lock(&app.state::<AppState>().widget_geometry).remove(&label);
            let _ = window.destroy();
        }
    }
    for widget in config.widgets.instances.iter().filter(|w| w.visible) {
        sync_widget(app, widget);
    }
}

fn sync_widget(app: &AppHandle, widget: &Widget) {
    let label = format!("{WIDGET_PREFIX}{}", widget.id);
    let geometry = (widget.x, widget.y, widget.width, widget.height);
    let state = app.state::<AppState>();
    let existing = app.get_webview_window(&label);
    if let Some(window) = &existing {
        let _ = window.set_resizable(!widget.locked);
    }
    if existing.is_some() && lock(&state.widget_geometry).get(&label) == Some(&geometry) {
        return;
    }
    let created = existing.is_none();
    let window = match existing {
        Some(window) => window,
        None => {
            let url = WebviewUrl::App(format!("index.html?view=widget&id={}", widget.id).into());
            let built = WebviewWindowBuilder::new(app, &label, url)
                .title(format!("Hearthdock {} widget", widget.kind))
                .inner_size(f64::from(widget.width), f64::from(widget.height))
                .min_inner_size(160.0, 110.0)
                .max_inner_size(900.0, 900.0)
                .decorations(false)
                .transparent(true)
                .shadow(false)
                .maximizable(false)
                .minimizable(false)
                .skip_taskbar(true)
                .focused(false)
                // Widgets belong to the desktop: other windows go above them.
                .always_on_bottom(true)
                .resizable(!widget.locked)
                .disable_drag_drop_handler()
                .visible(false)
                .build();
            match built {
                Ok(window) => window,
                Err(e) => {
                    log::error!("could not create {label}: {e}");
                    return;
                }
            }
        }
    };
    let areas: Vec<Rect> = ordered_areas(app);
    let scale = window.scale_factor().unwrap_or(1.0);
    let placed = rescue(
        Rect {
            x: widget.x,
            y: widget.y,
            width: (f64::from(widget.width) * scale) as i32,
            height: (f64::from(widget.height) * scale) as i32,
        },
        &areas,
    );
    // Record first so the move events this triggers are recognised as our own.
    lock(&state.widget_geometry).insert(label, geometry);
    let _ = window.set_position(PhysicalPosition::new(placed.x, placed.y));
    let _ = window.set_size(tauri::LogicalSize::new(widget.width, widget.height));
    if created {
        let _ = window.show();
    }
}

/// Work areas with the primary monitor first.
fn ordered_areas(app: &AppHandle) -> Vec<Rect> {
    let primary = app.primary_monitor().ok().flatten();
    let mut areas: Vec<Rect> = primary.iter().map(work_area).collect();
    if let Ok(all) = app.available_monitors() {
        areas.extend(all.iter().map(work_area));
    }
    areas
}

pub fn sync(app: &AppHandle, config: &Config) {
    let dock = (default_panel_size("dock").0, default_panel_size("dock").1);
    ensure_panel(app, "dock", config.dock.enabled, dock);
    ensure_panel(
        app,
        "topbar",
        config.topbar.enabled,
        default_panel_size("topbar"),
    );
    ensure_panel(
        app,
        "island",
        config.island.enabled,
        default_panel_size("island"),
    );
    sync_widgets(app, config);
}

fn create_surface(app: &AppHandle, surface: Surface) -> tauri::Result<WebviewWindow> {
    let label = surface.label();
    let url = WebviewUrl::App(format!("index.html?view={label}").into());
    let builder = WebviewWindowBuilder::new(app, label, url)
        .center()
        .visible(false);
    match surface {
        Surface::Launcher => builder
            .title("Hearthdock Launcher")
            .inner_size(760.0, 560.0)
            .decorations(false)
            .transparent(true)
            .resizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .build(),
        Surface::Settings => builder
            .title("Hearthdock Settings")
            .inner_size(900.0, 640.0)
            .min_inner_size(640.0, 460.0)
            .build(),
        Surface::Files => builder
            .title("Hearthdock Files")
            .inner_size(860.0, 580.0)
            .min_inner_size(600.0, 420.0)
            .build(),
    }
}

/// Show a surface, creating it if needed. Safe to call from any thread.
pub fn open_surface(app: &AppHandle, surface: Surface) {
    let app = app.clone();
    std::thread::spawn(move || {
        let window = match app.get_webview_window(surface.label()) {
            Some(window) => window,
            None => match create_surface(&app, surface) {
                Ok(window) => window,
                Err(e) => {
                    log::error!("could not open {surface:?}: {e}");
                    return;
                }
            },
        };
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        let _ = app.emit_to(surface.label(), "surface-shown", ());
    });
}

pub fn toggle_launcher(app: &AppHandle) {
    match app.get_webview_window("launcher") {
        Some(window) if window.is_visible().unwrap_or(false) => {
            let _ = window.hide();
        }
        _ => open_surface(app, Surface::Launcher),
    }
}

pub fn on_window_event(window: &Window, event: &WindowEvent) {
    let app = window.app_handle();
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let label = window.label();
    match event {
        WindowEvent::Focused(false) if label == "launcher" => {
            let _ = window.hide();
        }
        WindowEvent::Destroyed => {
            lock(&state.ready_windows).remove(label);
            crate::visualizer::unsubscribe(app, label);
        }
        WindowEvent::Moved(_) | WindowEvent::Resized(_) if label.starts_with(WIDGET_PREFIX) => {
            remember_widget_geometry(window, &state);
        }
        _ => {}
    }
}

fn remember_widget_geometry(window: &Window, state: &AppState) {
    if !window.is_visible().unwrap_or(false) || window.is_minimized().unwrap_or(true) {
        return;
    }
    let (Ok(position), Ok(size), Ok(scale)) = (
        window.outer_position(),
        window.inner_size(),
        window.scale_factor(),
    ) else {
        return;
    };
    let logical = size.to_logical::<f64>(scale);
    let geometry = (
        position.x,
        position.y,
        logical.width.round() as u32,
        logical.height.round() as u32,
    );
    // Windows parks hidden windows far off screen; never persist that.
    if geometry.0 <= -31_000 || geometry.2 == 0 || geometry.3 == 0 {
        return;
    }
    let label = window.label().to_string();
    if lock(&state.widget_geometry).insert(label.clone(), geometry) == Some(geometry) {
        return;
    }
    let id = label.trim_start_matches(WIDGET_PREFIX).to_string();
    let _ = state.mutate(window.app_handle(), |config| {
        if let Some(w) = config.widgets.instances.iter_mut().find(|w| w.id == id) {
            (w.x, w.y, w.width, w.height) = geometry;
        }
        Ok(())
    });
}
