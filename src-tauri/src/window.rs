//! ウィンドウの出し入れ。閉じても終了せず、隠すだけにする。

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager, WebviewWindow};

/// 知らせるために出したウィンドウか。返事のあと、元どおり隠す。
#[derive(Default)]
pub struct ShownForAlert(AtomicBool);

fn main_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("main")
}

pub fn show(app: &AppHandle) {
    // 利用者が開いたものは、勝手に隠さない。
    app.state::<ShownForAlert>()
        .0
        .store(false, Ordering::SeqCst);
    bring_to_front(app);
}

fn bring_to_front(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    let _ = app.show();
    if let Some(window) = main_window(app) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn hide(app: &AppHandle) {
    if let Some(window) = main_window(app) {
        let _ = window.hide();
    }
    // 直前に使っていたアプリへ戻す。
    #[cfg(target_os = "macos")]
    let _ = app.hide();
}

pub fn show_alert(app: &AppHandle) {
    let Some(window) = main_window(app) else {
        return;
    };
    let was_open = window.is_visible().unwrap_or(true) && !window.is_minimized().unwrap_or(false);
    app.state::<ShownForAlert>()
        .0
        .store(!was_open, Ordering::SeqCst);
    let _ = window.set_always_on_top(true);
    bring_to_front(app);
}

pub fn end_alert(app: &AppHandle) {
    // E2E では、隠れると描画が止まるため、常に手前に置いている。
    #[cfg(not(feature = "e2e"))]
    if let Some(window) = main_window(app) {
        let _ = window.set_always_on_top(false);
    }
    if app.state::<ShownForAlert>().0.swap(false, Ordering::SeqCst) {
        hide(app);
    }
}
