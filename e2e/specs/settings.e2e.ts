import { browser, expect } from "@wdio/globals";
import * as app from "../helpers";

/** 鳴った音の数を数える。 */
const countTones = () =>
  browser.execute(() => {
    const w = window as any;
    w.tones = 0;
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      if (this.context.state === "running") w.tones++;
      original.call(this, when);
    };
  });
const tones = () => browser.execute(() => (window as any).tones as number);

describe("設定", () => {
  it("S01 間隔を変えると、保存して残り時間に反映する", async () => {
    await app.start();
    await app.typeInterval("25");
    await app.eventually(() => app.savedSettings().intervalMinutes, 25);
    await app.eventually(() => app.remaining().getText(), "25:00");
    await app.button("開始").click();
    await app.eventually(app.remainingMinutes, "24");
  });

  it("S02 進行中に変えた間隔は、次の回から使う", async () => {
    await app.start();
    await app.button("開始").click();
    await app.typeInterval("10");
    await app.eventually(() => app.savedSettings().intervalMinutes, 10);
    await app.eventually(app.remainingMinutes, "39");
    await app.advance(2400);
    await app.button("次を始める").click();
    await app.eventually(app.remainingMinutes, "09");
  });

  it("S03 使えない間隔は保存しない", async () => {
    await app.start();
    await app.typeInterval("0");
    await app.button("開始").click();
    await app.eventually(app.remainingMinutes, "39");
    await expect(app.interval()).toHaveValue("40");
    expect(app.savedSettings().intervalMinutes).toBe(40);
  });

  it("S04 時間になると音が鳴り、オフにすると鳴らない", async () => {
    await app.start();
    await countTones();
    await app.button("開始").click();
    await app.advance(2400);
    await expect(app.dialog()).toBeDisplayed();
    await app.eventually(tones, 2);
    await app.button("タイマーを止める").click();
    await app.field("音を鳴らす").click();
    await app.eventually(() => app.savedSettings().sound, false);
    await app.button("開始").click();
    await app.advance(2400);
    await expect(app.dialog()).toBeDisplayed();
    await browser.pause(300);
    expect(await tones()).toBe(2);
  });

  it("S05 保存できなければ、知らせて元の設定に戻す", async () => {
    await app.start();
    app.blockSaving();
    await app.field("音を鳴らす").click();
    await expect(app.button("閉じる")).toBeDisplayed();
    await app.eventually(() => app.field("音を鳴らす").isSelected(), true);
    app.allowSaving();
    await app.button("閉じる").click();
    await expect(app.button("閉じる")).not.toBeExisting();
  });
});
