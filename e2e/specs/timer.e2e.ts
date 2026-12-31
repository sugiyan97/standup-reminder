import { browser, expect } from "@wdio/globals";
import { Key } from "webdriverio";
import * as app from "../helpers";

describe("タイマー", () => {
  it("T01 開始すると、実際の時間で減っていく", async () => {
    await app.start();
    await expect(app.remaining()).toHaveText("40:00");
    await expect(app.button("リセット")).toBeDisabled();
    await app.button("開始").click();
    await app.expectPhase("立ち上がるまで");
    await app.eventually(() => app.remaining().getText(), "39:58");
    await expect(app.button("リセット")).toBeEnabled();
  });

  it("T02 一時停止すると止まり、続きから再開する", async () => {
    await app.start();
    await app.button("開始").click();
    await app.advance(600);
    await app.eventually(app.remainingMinutes, "29");
    await app.button("一時停止").click();
    await app.expectPhase("一時停止中");
    const stopped = await app.remaining().getText();
    await browser.pause(1_500);
    expect(await app.remaining().getText()).toBe(stopped);
    await app.button("再開").click();
    await app.expectPhase("立ち上がるまで");
    await app.eventually(app.remainingMinutes, "29");
  });

  it("T03 リセットすると、最初の状態に戻る", async () => {
    await app.start();
    await app.button("開始").click();
    await app.advance(600);
    await app.button("リセット").click();
    await app.expectPhase("停止中");
    await expect(app.remaining()).toHaveText("40:00");
    await expect(app.button("開始")).toBeDisplayed();
  });

  it("T04 時間になると知らせ、次を始められる", async () => {
    await app.start();
    await app.button("開始").click();
    await app.advance(2400);
    await expect(app.dialog()).toBeDisplayed();
    await app.expectPhase("立ち上がる時間です");
    await app.button("次を始める").click();
    await expect(app.dialog()).not.toBeExisting();
    await app.expectPhase("立ち上がるまで");
    await app.eventually(app.remainingMinutes, "39");
  });

  it("T05 5 分後にもう一度知らせ、間隔の設定は変えない", async () => {
    await app.start();
    await app.button("開始").click();
    await app.advance(2400);
    await app.button("5 分後にもう一度").click();
    await app.eventually(app.remainingMinutes, "04");
    await expect(app.interval()).toHaveValue("40");
    await app.advance(300);
    await expect(app.dialog()).toBeDisplayed();
    await app.button("タイマーを止める").click();
    await app.expectPhase("停止中");
    await expect(app.remaining()).toHaveText("40:00");
  });

  it("T06 打っている途中のキーで閉じず、手が止まれば Esc で閉じられる", async () => {
    await app.start();
    await app.button("開始").click();
    await app.advance(2400);
    await expect(app.dialog()).toBeDisplayed();
    await browser.execute(() => {
      for (const key of ["Enter", " ", "Escape"])
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
        );
    });
    await browser.pause(300);
    await expect(app.dialog()).toBeDisplayed();
    expect(await browser.execute(() => document.activeElement!.textContent)).toBe(
      "5 分後にもう一度",
    );
    await browser.pause(900);
    await browser.keys(Key.Escape);
    await expect(app.dialog()).not.toBeExisting();
    await app.expectPhase("停止中");
  });

  it("T07 残り 5 分を切ると、色が変わる", async () => {
    await app.start();
    const color = () =>
      browser.execute(
        () => getComputedStyle(document.querySelector('[data-testid="ring"]')!).color,
      );
    await app.button("開始").click();
    await app.expectPhase("立ち上がるまで");
    const normal = await color();
    await app.advance(2110);
    await app.eventually(app.remainingMinutes, "04");
    expect(await color()).not.toBe(normal);
  });
});
