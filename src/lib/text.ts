import type { Phase } from "./api";

/** 画面の文言。通知とトレイの文言は Rust 側（main.rs / tray.rs）にある。 */
export const text = {
  phase: {
    idle: "停止中",
    running: "立ち上がるまで",
    paused: "一時停止中",
    due: "立ち上がる時間です",
  } satisfies Record<Phase, string>,
  start: "開始",
  pause: "一時停止",
  resume: "再開",
  reset: "リセット",
  alarmAt: (time: string) => `${time} にお知らせします`,
  elapsed: (elapsed: string, total: string) => `経過 ${elapsed} / ${total}`,
  settings: "設定",
  interval: "お知らせの間隔",
  minutes: "分",
  intervalNextCycle: "変えた間隔は、次の回から使います。",
  sound: "音を鳴らす",
  bringToFront: "時間になったら、ウィンドウを手前に出す",
  staysInTray: "ウィンドウを閉じても、メニューバー（タスクトレイ）で動き続けます。",
  dueBody: "少し歩いたり、体を伸ばしたりしましょう。",
  next: "次を始める",
  snooze: "5 分後にもう一度",
  finish: "タイマーを止める",
  saveFailed: (reason: string) => `設定を保存できませんでした（${reason}）`,
  failed: (reason: string) => `操作できませんでした（${reason}）`,
  dismiss: "閉じる",
  crashed: "画面の表示中に問題が起きました",
  reload: "読み込み直す",
};
