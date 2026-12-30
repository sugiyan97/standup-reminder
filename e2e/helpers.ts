import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { $, browser, expect } from "@wdio/globals";

/** アプリの e2e ビルドが使う場所（src-tauri/src/main.rs の config_dir）。 */
const configDir = path.join(os.tmpdir(), "standup-reminder-e2e");
const settingsFile = path.join(configDir, "settings.json");
export const savedSettings = () => JSON.parse(fs.readFileSync(settingsFile, "utf8"));

/** 保存できない状態にする（設定ファイルの場所にフォルダを置く）。 */
export function blockSaving() {
  fs.rmSync(settingsFile, { force: true });
  fs.mkdirSync(path.join(settingsFile, "blocked"), { recursive: true });
}
export const allowSaving = () => fs.rmSync(settingsFile, { recursive: true, force: true });

/** Rust 側の命令を直接呼ぶ。`e2e_` で始まる命令は、e2e ビルドにだけある。 */
export const invoke = <T = void>(command: string, args: Record<string, unknown> = {}) =>
  browser.execute(
    (c, a) => (window as any).__TAURI__.core.invoke(c, a) as Promise<T>,
    command,
    args,
  ) as Promise<T>;

/** 時間を進める。 */
export const advance = (secs: number) => invoke("e2e_advance", { secs });
/** トレイのメニューを選ぶ。 */
export const tray = (id: "open" | "toggle" | "reset") => invoke("e2e_tray", { id });
export const isVisible = () => invoke<boolean>("e2e_is_visible");

/** 既定の設定で、止まっている状態から始める。 */
export async function start(settings: Record<string, unknown> = {}) {
  await expect(remaining()).toBeExisting();
  await tray("open");
  await tray("reset");
  await invoke("set_settings", {
    settings: { intervalMinutes: 40, sound: true, bringToFront: true, ...settings },
  });
  // 画面は設定を起動時に読むため、読み込み直す。この命令自身の返事は、
  // 読み込み直しと一緒に失われることがある。
  await browser.setTimeout({ script: 3_000 });
  await browser
    .execute(() => {
      document.body.dataset.stale = "true";
      setTimeout(() => location.reload(), 100);
    })
    .catch(() => {});
  await browser.pause(300);
  await browser.waitUntil(
    () =>
      browser.execute(
        () => !document.body.dataset.stale && !!document.querySelector('[data-testid="remaining"]'),
      ),
    { timeout: 20_000, timeoutMsg: "the window did not load" },
  );
}

/** 値が期待どおりになるまで待つ。ならなければ、最後の値を見せて失敗する。 */
export async function eventually<T>(read: () => Promise<T> | T, expected: T) {
  let last: T | undefined;
  try {
    await browser.waitUntil(
      async () => {
        last = await read();
        return JSON.stringify(last) === JSON.stringify(expected);
      },
      { interval: 50 },
    );
  } catch {
    expect(last).toEqual(expected);
  }
}

export const button = (name: string) => $(`//button[normalize-space(.)="${name}"]`);
export const field = (label: string) => $(`//label[normalize-space(.)="${label}"]//input`);
export const interval = () => $("#interval");
/** 間隔を書き換える。組み込みのドライバーのキー入力は、前の値の後ろに足される。 */
export const typeInterval = (minutes: string) =>
  browser.execute((value) => {
    const input = document.querySelector<HTMLInputElement>("#interval")!;
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, minutes);
export const dialog = () => $("dialog[open]");
export const remaining = () => $('[data-testid="remaining"]');
export const phase = () => $('main [role="status"]');

/** 残りの分。動いている間は秒が変わるため、分だけを比べる。 */
export const remainingMinutes = async () => (await remaining().getText()).split(":")[0];
export const expectPhase = (name: string) => eventually(() => phase().getText(), name);
