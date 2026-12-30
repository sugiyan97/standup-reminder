//! 設定。アプリの設定フォルダの `settings.json` に保存する。

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};
use std::time::Duration;

const MINUTES: std::ops::RangeInclusive<u64> = 1..=240;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub interval_minutes: u64,
    pub sound: bool,
    /// 時間になったら、ウィンドウを手前に出す。
    pub bring_to_front: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            interval_minutes: 40,
            sound: true,
            bring_to_front: true,
        }
    }
}

impl Settings {
    pub fn interval(&self) -> Duration {
        Duration::from_secs(self.interval_minutes * 60)
    }

    fn is_valid(&self) -> bool {
        MINUTES.contains(&self.interval_minutes)
    }
}

pub struct SettingsStore {
    file: PathBuf,
    current: Mutex<Settings>,
}

impl SettingsStore {
    /// ファイルがない・壊れているときは、既定の設定で始める。
    pub fn load(file: PathBuf) -> Self {
        let current = std::fs::read(&file)
            .ok()
            .and_then(|json| serde_json::from_slice(&json).ok())
            .filter(Settings::is_valid)
            .unwrap_or_default();
        SettingsStore {
            file,
            current: Mutex::new(current),
        }
    }

    pub fn get(&self) -> Settings {
        self.current
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// 保存できたときだけ、設定を変える。
    pub fn set(&self, settings: Settings) -> std::io::Result<()> {
        if !settings.is_valid() {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                "間隔は 1〜240 分で指定してください",
            ));
        }
        let mut current = self.current.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(dir) = self.file.parent() {
            std::fs::create_dir_all(dir)?;
        }
        // 途中で終了しても壊れないよう、別名で書いてから置き換える。
        let temp = self.file.with_extension("json.tmp");
        std::fs::write(&temp, serde_json::to_vec_pretty(&settings)?)?;
        std::fs::rename(temp, &self.file)?;
        *current = settings;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn survives_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("config/settings.json");
        let store = SettingsStore::load(file.clone());
        assert_eq!(store.get(), Settings::default());
        let changed = Settings {
            interval_minutes: 25,
            sound: false,
            bring_to_front: false,
        };
        store.set(changed.clone()).unwrap();
        assert_eq!(SettingsStore::load(file).get(), changed);
    }

    #[test]
    fn falls_back_to_defaults() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("settings.json");
        for broken in ["{ not json", r#"{"intervalMinutes": 0}"#] {
            std::fs::write(&file, broken).unwrap();
            assert_eq!(SettingsStore::load(file.clone()).get(), Settings::default());
        }
        std::fs::write(&file, r#"{"intervalMinutes": 50, "unknown": 1}"#).unwrap();
        let settings = SettingsStore::load(file).get();
        assert_eq!((settings.interval_minutes, settings.sound), (50, true));
    }

    #[test]
    fn keeps_the_old_settings_when_the_new_ones_cannot_be_used() {
        let dir = tempfile::tempdir().unwrap();
        let store = SettingsStore::load(dir.path().join("settings.json"));
        for interval_minutes in [0, 241] {
            let invalid = Settings {
                interval_minutes,
                ..Settings::default()
            };
            assert!(store.set(invalid).is_err());
        }
        // 保存先のフォルダの場所に、ファイルがある。
        std::fs::write(dir.path().join("blocked"), "").unwrap();
        let store = SettingsStore::load(dir.path().join("blocked/settings.json"));
        let changed = Settings {
            sound: false,
            ..Settings::default()
        };
        assert!(store.set(changed).is_err());
        assert_eq!(store.get(), Settings::default());
    }
}
