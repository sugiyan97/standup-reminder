#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#![deny(unsafe_code)]

//! 時間の管理・通知・常駐はすべてここ（Rust）で行い、画面は表示と操作だけを
//! 受け持つ。ウィンドウを隠していても、タイマーは動き続ける。

mod clock;
mod commands;
mod settings;
mod timer;
mod tray;
mod window;

use clock::Clock;
use settings::SettingsStore;
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use timer::{Phase, Snapshot, Timer};

// e2e feature は任意のスクリプトを実行できる WebDriver サーバーを組み込む
// ため、配布するビルドに混ざらないようにする。
#[cfg(all(feature = "e2e", not(debug_assertions)))]
compile_error!("the `e2e` feature is for debug builds only");

fn config_dir(_app: &AppHandle) -> tauri::Result<std::path::PathBuf> {
    // E2E は、利用者の設定に触れない。
    #[cfg(feature = "e2e")]
    return Ok(std::env::temp_dir().join("standup-reminder-e2e"));
    #[cfg(not(feature = "e2e"))]
    _app.path().app_config_dir()
}

fn notify(_app: &AppHandle) {
    #[cfg(not(feature = "e2e"))]
    {
        use tauri_plugin_notification::NotificationExt;
        let result = _app
            .notification()
            .builder()
            .title("立ち上がる時間です")
            .body("少し歩いたり、体を伸ばしたりしましょう。")
            .show();
        if let Err(e) = result {
            eprintln!("cannot show the notification: {e}");
        }
    }
}

fn publish(app: &AppHandle, before: Option<&Snapshot>, now: &Snapshot) {
    let _ = app.emit("timer", now);
    app.state::<tray::Tray>().show(before, now);

    let was_due = before.is_some_and(|s| s.phase == Phase::Due);
    let is_due = now.phase == Phase::Due;
    if is_due && !was_due {
        notify(app);
        if app.state::<SettingsStore>().get().bring_to_front {
            window::show_alert(app);
        }
    } else if was_due && !is_due {
        window::end_alert(app);
    }
}

fn main() {
    let builder = tauri::Builder::default();

    #[cfg(feature = "e2e")]
    let builder = builder
        .plugin(tauri_plugin_wdio::init())
        .plugin(tauri_plugin_wdio_webdriver::init());
    // 二重に起動したら、動いているほうのウィンドウを出す。
    #[cfg(not(feature = "e2e"))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
        window::show(app)
    }));

    builder
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_timer,
            commands::start,
            commands::pause,
            commands::reset,
            commands::snooze,
            commands::get_settings,
            commands::set_settings,
            #[cfg(feature = "e2e")]
            commands::e2e::e2e_advance,
            #[cfg(feature = "e2e")]
            commands::e2e::e2e_tray,
            #[cfg(feature = "e2e")]
            commands::e2e::e2e_close,
            #[cfg(feature = "e2e")]
            commands::e2e::e2e_is_visible,
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                window::hide(window.app_handle());
            }
        })
        .setup(|app| {
            let handle = app.handle().clone();
            let store = SettingsStore::load(config_dir(&handle)?.join("settings.json"));
            let clock = Clock::new(Timer::new(store.get().interval()));
            app.manage(window::ShownForAlert::default());
            app.manage(tray::build(&handle, &clock.snapshot())?);
            app.manage(store);
            app.manage(clock);

            #[cfg(feature = "e2e")]
            for window in app.webview_windows().values() {
                window.set_always_on_top(true)?;
                window.set_visible_on_all_workspaces(true)?;
            }

            std::thread::spawn(move || {
                let clock = handle.state::<Clock>();
                clock.run(|before, now| publish(&handle, before, now))
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to start the application")
        .run(|_app, _event| {
            // 隠したあと、Dock のアイコンから開き直せるようにする。
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                window::show(_app);
            }
        });
}
