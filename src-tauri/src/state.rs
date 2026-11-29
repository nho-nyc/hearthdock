//! Shared application state. The configuration here is the single source of truth.
use hearth_core::apps::AppEntry;
use hearth_core::config::Config;
use hearth_core::monitor::{Monitor, Snapshot};
use hearth_core::store::{LoadOutcome, Store};
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

/// A panic while holding a lock must not take the whole app down with it.
pub fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[derive(Default)]
pub struct Catalog {
    pub apps: Arc<Vec<AppEntry>>,
    pub scanned: bool,
    pub error: Option<String>,
}

pub struct AppState {
    pub started: Instant,
    /// Milliseconds from start until each window first reported ready.
    pub ready_after_ms: Mutex<HashMap<String, u64>>,
    config: Arc<Mutex<Config>>,
    store: Arc<Store>,
    save_requests: Sender<()>,
    pub config_dir: PathBuf,
    pub load_outcome: LoadOutcome,
    pub catalog: Mutex<Catalog>,
    /// Held for the length of a scan so two never run at once.
    pub scan_lock: Mutex<()>,
    pub icons: Mutex<HashMap<String, String>>,
    pub monitor: Mutex<(Monitor, Option<(Instant, Snapshot)>)>,
    pub panel_sizes: Mutex<HashMap<String, (f64, f64)>>,
    /// Last geometry applied to or reported by each widget window.
    pub widget_geometry: Mutex<HashMap<String, (i32, i32, u32, u32)>>,
    pub sync_requests: Mutex<Option<Sender<()>>>,
    pub hotkey_error: Mutex<Option<String>>,
    pub ready_windows: Mutex<HashSet<String>>,
    pub frontend_errors: Mutex<Vec<String>>,
    pub visualizer_subscribers: Mutex<HashSet<String>>,
    pub visualizer_stop: Mutex<Option<Arc<AtomicBool>>>,
}

impl AppState {
    pub fn load(app: &AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        // The override lets CI run against a throwaway profile.
        let config_dir = match std::env::var_os("HEARTHDOCK_CONFIG_DIR") {
            Some(dir) => PathBuf::from(dir),
            None => app.path().app_config_dir()?,
        };
        let store = Arc::new(Store::new(config_dir.join("config.json")));
        let (config, load_outcome) = store.load();
        log::info!("configuration: {load_outcome:?}");
        let config = Arc::new(Mutex::new(config));

        let (save_requests, inbox) = mpsc::channel::<()>();
        {
            let (config, store) = (config.clone(), store.clone());
            std::thread::spawn(move || {
                while inbox.recv().is_ok() {
                    // Coalesce bursts, such as the events fired while dragging a widget.
                    while inbox.recv_timeout(Duration::from_millis(400)).is_ok() {}
                    let snapshot = lock(&config).clone();
                    if let Err(e) = store.save(&snapshot) {
                        log::error!("could not save configuration: {e}");
                    }
                }
            });
        }

        Ok(Self {
            started: Instant::now(),
            ready_after_ms: Mutex::default(),
            config,
            store,
            save_requests,
            config_dir,
            load_outcome,
            catalog: Mutex::default(),
            scan_lock: Mutex::default(),
            icons: Mutex::default(),
            monitor: Mutex::new((Monitor::new(), None)),
            panel_sizes: Mutex::default(),
            widget_geometry: Mutex::default(),
            sync_requests: Mutex::default(),
            hotkey_error: Mutex::default(),
            ready_windows: Mutex::default(),
            frontend_errors: Mutex::default(),
            visualizer_subscribers: Mutex::default(),
            visualizer_stop: Mutex::default(),
        })
    }

    pub fn config(&self) -> Config {
        lock(&self.config).clone()
    }

    pub fn request_sync(&self) {
        if let Some(sender) = lock(&self.sync_requests).as_ref() {
            let _ = sender.send(());
        }
    }

    /// Change the configuration atomically, persist it and tell every window.
    pub fn mutate(
        &self,
        app: &AppHandle,
        change: impl FnOnce(&mut Config) -> Result<(), String>,
    ) -> Result<Config, String> {
        let (before, after) = {
            let mut guard = lock(&self.config);
            let before = guard.clone();
            let mut next = before.clone();
            change(&mut next)?;
            next.sanitize();
            *guard = next.clone();
            (before, next)
        };
        if before != after {
            let _ = self.save_requests.send(());
            if let Err(e) = app.emit("config-changed", &after) {
                log::warn!("could not broadcast configuration: {e}");
            }
            if before.launcher.hotkey != after.launcher.hotkey {
                crate::hotkey::apply(app);
            }
            self.request_sync();
        }
        Ok(after)
    }

    pub fn flush(&self) {
        if let Err(e) = self.store.save(&self.config()) {
            log::error!("could not save configuration on exit: {e}");
        }
    }
}
