import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type Phase = "idle" | "running" | "paused" | "due";

export interface Timer {
  phase: Phase;
  remainingSecs: number;
  totalSecs: number;
}

export interface Settings {
  intervalMinutes: number;
  sound: boolean;
  bringToFront: boolean;
}

// 操作した順に届ける。例えば、間隔を変えてすぐ「開始」を押したときに、前の
// 間隔で始まらないようにする。
let queue: Promise<unknown> = Promise.resolve();
function send(command: string, args?: Record<string, unknown>): Promise<void> {
  const result = queue.then(() => invoke<void>(command, args));
  queue = result.catch(() => {});
  return result;
}

export const api = {
  getTimer: () => invoke<Timer>("get_timer"),
  getSettings: () => invoke<Settings>("get_settings"),
  setSettings: (settings: Settings) => send("set_settings", { settings }),
  start: () => send("start"),
  pause: () => send("pause"),
  reset: () => send("reset"),
  snooze: () => send("snooze"),
  onTimer: (handler: (timer: Timer) => void) =>
    listen<Timer>("timer", (event) => handler(event.payload)),
};
