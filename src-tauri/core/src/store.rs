//! Crash-safe configuration persistence.
use crate::config::Config;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

#[derive(Debug, PartialEq)]
pub enum LoadOutcome {
    Loaded,
    FirstRun,
    /// The main file was unreadable; `Config` came from the backup.
    RecoveredFromBackup,
    /// Nothing was readable; the damaged file was kept aside.
    ResetAfterCorruption,
}

pub struct Store {
    path: PathBuf,
}

impl Store {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    fn backup_path(&self) -> PathBuf {
        self.path.with_extension("json.bak")
    }

    pub fn load(&self) -> (Config, LoadOutcome) {
        if let Some(config) = read(&self.path) {
            return (config, LoadOutcome::Loaded);
        }
        let main_exists = self.path.exists();
        if let Some(config) = read(&self.backup_path()) {
            if main_exists {
                let _ = fs::rename(&self.path, self.path.with_extension("json.corrupt"));
            }
            return (config, LoadOutcome::RecoveredFromBackup);
        }
        if main_exists {
            let _ = fs::rename(&self.path, self.path.with_extension("json.corrupt"));
            return (Config::initial(), LoadOutcome::ResetAfterCorruption);
        }
        (Config::initial(), LoadOutcome::FirstRun)
    }

    /// Write to a temporary file, keep the previous version as a backup, then rename.
    pub fn save(&self, config: &Config) -> std::io::Result<()> {
        if let Some(parent) = self.path.parent() {
            fs::create_dir_all(parent)?;
        }
        let temp = self.path.with_extension("json.tmp");
        let mut file = fs::File::create(&temp)?;
        file.write_all(serde_json::to_string_pretty(config)?.as_bytes())?;
        file.sync_all()?;
        drop(file);
        if read(&self.path).is_some() {
            fs::copy(&self.path, self.backup_path())?;
        }
        fs::rename(&temp, &self.path)
    }
}

fn read(path: &Path) -> Option<Config> {
    Config::parse(&fs::read_to_string(path).ok()?).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_and_reloads() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::new(dir.path().join("nested/config.json"));
        assert_eq!(store.load().1, LoadOutcome::FirstRun);
        let mut config = Config::initial();
        config.dock.icon_size = 64;
        store.save(&config).unwrap();
        assert_eq!(store.load(), (config, LoadOutcome::Loaded));
    }

    #[test]
    fn recovers_from_backup_when_main_file_is_damaged() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.json");
        let store = Store::new(path.clone());
        store.save(&Config::initial()).unwrap();
        let mut second = Config::initial();
        second.dock.icon_size = 50;
        store.save(&second).unwrap();
        fs::write(&path, "{ broken").unwrap();
        let (config, outcome) = store.load();
        assert_eq!(outcome, LoadOutcome::RecoveredFromBackup);
        assert_eq!(config, Config::initial());
    }

    #[test]
    fn keeps_the_damaged_file_when_resetting() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.json");
        fs::write(&path, "garbage").unwrap();
        assert_eq!(
            Store::new(path.clone()).load().1,
            LoadOutcome::ResetAfterCorruption
        );
        assert!(path.with_extension("json.corrupt").exists());
    }
}
