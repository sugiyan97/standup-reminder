use crate::clock::Clock;
use crate::settings::{Settings, SettingsStore};
use crate::timer::{Snapshot, Timer};
use tauri::State;

// 操作の結果は、戻り値ではなく `timer` イベントで画面に届く。

#[tauri::command]
pub fn get_timer(clock: State<Clock>) -> Snapshot {
    clock.snapshot()
}

#[tauri::command]
pub fn start(clock: State<Clock>) {
    clock.update(Timer::start);
}

#[tauri::command]
pub fn pause(clock: State<Clock>) {
    clock.update(Timer::pause);
}

#[tauri::command]
pub fn reset(clock: State<Clock>) {
    clock.update(Timer::reset);
}

#[tauri::command]
pub fn snooze(clock: State<Clock>) {
    clock.update(Timer::snooze);
}

#[tauri::command]
pub fn get_settings(store: State<SettingsStore>) -> Settings {
    store.get()
}

#[tauri::command]
pub fn set_settings(
    store: State<SettingsStore>,
    clock: State<Clock>,
    settings: Settings,
) -> Result<(), String> {
    let interval = settings.interval();
    store.set(settings).map_err(|e| e.to_string())?;
    clock.update(|timer| timer.set_interval(interval));
    Ok(())
}

/// E2E から、時間の経過や、WebDriver では触れない OS の部品を動かす。
#[cfg(feature = "e2e")]
pub mod e2e {
    use super::*;
    use std::time::Duration;
    use tauri::{AppHandle, Manager, WebviewWindow};

    #[tauri::command]
    pub fn e2e_advance(clock: State<Clock>, secs: u64) {
        clock.update(|timer| timer.advance(Duration::from_secs(secs)));
    }

    #[tauri::command]
    pub fn e2e_tray(app: AppHandle, id: String) {
        crate::tray::on_menu(&app, &id);
    }

    #[tauri::command]
    pub fn e2e_close(window: WebviewWindow) -> Result<(), String> {
        window.close().map_err(|e| e.to_string())
    }

    #[tauri::command]
    pub fn e2e_is_visible(app: AppHandle) -> bool {
        app.get_webview_window("main")
            .is_some_and(|w| w.is_visible().unwrap_or(false))
    }
}
