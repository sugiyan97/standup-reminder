//! メニューバー（Windows ではタスクトレイ）の常駐アイコン。

use crate::clock::Clock;
use crate::timer::{Phase, Snapshot, Timer};
use crate::window;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

const OPEN: &str = "open";
const TOGGLE: &str = "toggle";
const RESET: &str = "reset";
const QUIT: &str = "quit";

pub struct Tray {
    icon: TrayIcon,
    status: MenuItem<Wry>,
    toggle: MenuItem<Wry>,
    reset: MenuItem<Wry>,
}

fn status_text(s: &Snapshot) -> String {
    let time = format!("{:02}:{:02}", s.remaining_secs / 60, s.remaining_secs % 60);
    match s.phase {
        Phase::Idle => "停止中".into(),
        Phase::Running => format!("残り {time}"),
        Phase::Paused => format!("一時停止中（残り {time}）"),
        Phase::Due => "立ち上がる時間です".into(),
    }
}

fn toggle_text(phase: Phase) -> &'static str {
    match phase {
        Phase::Idle => "開始",
        Phase::Running => "一時停止",
        Phase::Paused => "再開",
        Phase::Due => "次を始める",
    }
}

pub fn build(app: &AppHandle, now: &Snapshot) -> tauri::Result<Tray> {
    let item =
        |id: &str, text: &str, enabled| MenuItem::with_id(app, id, text, enabled, None::<&str>);
    let status = item("status", &status_text(now), false)?;
    let toggle = item(TOGGLE, toggle_text(now.phase), true)?;
    let reset = item(RESET, "リセット", now.phase != Phase::Idle)?;
    let menu = Menu::with_items(
        app,
        &[
            &status,
            &PredefinedMenuItem::separator(app)?,
            &toggle,
            &reset,
            &PredefinedMenuItem::separator(app)?,
            &item(OPEN, "ウィンドウを開く", true)?,
            &item(QUIT, "終了", true)?,
        ],
    )?;

    // macOS のメニューバーは、明暗に合わせて色が変わる単色のアイコンを使う。
    let builder = TrayIconBuilder::with_id("main");
    #[cfg(target_os = "macos")]
    let builder = builder.icon_templated(tauri::include_image!("icons/tray.png"));
    #[cfg(not(target_os = "macos"))]
    let builder = builder.icon(tauri::include_image!("icons/32x32.png"));

    let icon = builder
        .tooltip("StandUp Reminder")
        .menu(&menu)
        // Windows では、左クリックでウィンドウを開くのが普通。
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| on_menu(app, event.id().as_ref()))
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
                && !cfg!(target_os = "macos")
            {
                window::show(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(Tray {
        icon,
        status,
        toggle,
        reset,
    })
}

pub fn on_menu(app: &AppHandle, id: &str) {
    let clock = app.state::<Clock>();
    match id {
        OPEN => window::show(app),
        TOGGLE if clock.snapshot().phase == Phase::Running => clock.update(Timer::pause),
        TOGGLE => clock.update(Timer::start),
        RESET => clock.update(Timer::reset),
        QUIT => app.exit(0),
        _ => {}
    }
}

impl Tray {
    /// 表示を合わせる。失敗しても、次の更新で直るため無視する。
    pub fn show(&self, before: Option<&Snapshot>, now: &Snapshot) {
        let status = status_text(now);
        let _ = self.status.set_text(&status);
        let _ = self
            .icon
            .set_tooltip(Some(format!("StandUp Reminder - {status}")));
        if before.map(|s| s.phase) != Some(now.phase) {
            let _ = self.toggle.set_text(toggle_text(now.phase));
            let _ = self.reset.set_enabled(now.phase != Phase::Idle);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn status_shows_the_remaining_time() {
        let text = |phase, remaining_secs| {
            status_text(&Snapshot {
                phase,
                remaining_secs,
                total_secs: 7200,
            })
        };
        assert_eq!(text(Phase::Idle, 7200), "停止中");
        assert_eq!(text(Phase::Running, 65), "残り 01:05");
        assert_eq!(text(Phase::Paused, 7200), "一時停止中（残り 120:00）");
        assert_eq!(text(Phase::Due, 0), "立ち上がる時間です");
    }
}
