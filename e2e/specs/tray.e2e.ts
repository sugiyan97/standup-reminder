import { expect } from "@wdio/globals";
import * as app from "../helpers";

describe("常駐", () => {
  it("R01 トレイから、開始・一時停止・リセットができる", async () => {
    await app.start();
    await app.tray("toggle");
    await app.expectPhase("立ち上がるまで");
    await app.tray("toggle");
    await app.expectPhase("一時停止中");
    await app.tray("toggle");
    await app.expectPhase("立ち上がるまで");
    await app.tray("reset");
    await app.expectPhase("停止中");
  });

  it("R02 閉じても動き続け、トレイから開き直せる", async () => {
    await app.start();
    await app.button("開始").click();
    await app.expectPhase("立ち上がるまで");
    await app.invoke("e2e_close");
    await app.eventually(app.isVisible, false);
    await app.advance(600);
    await app.tray("open");
    await app.eventually(app.isVisible, true);
    await app.eventually(app.remainingMinutes, "29");
  });

  it("R03 閉じていても時間になると出てきて、返事をすると元どおり隠れる", async () => {
    await app.start();
    await app.button("開始").click();
    await app.expectPhase("立ち上がるまで");
    await app.invoke("e2e_close");
    await app.eventually(app.isVisible, false);
    await app.advance(2400);
    await app.eventually(app.isVisible, true);
    await expect(app.dialog()).toBeDisplayed();
    await app.button("次を始める").click();
    await app.eventually(app.isVisible, false);
  });

  it("R04 開いていたウィンドウは、返事をしても隠さない", async () => {
    await app.start();
    await app.button("開始").click();
    await app.advance(2400);
    await app.button("次を始める").click();
    await app.expectPhase("立ち上がるまで");
    expect(await app.isVisible()).toBe(true);
  });

  it("R05 手前に出さない設定では、隠れたままにする", async () => {
    await app.start({ bringToFront: false });
    await app.button("開始").click();
    await app.expectPhase("立ち上がるまで");
    await app.invoke("e2e_close");
    await app.eventually(app.isVisible, false);
    await app.advance(2400);
    await app.eventually(
      async () => (await app.invoke<{ phase: string }>("get_timer")).phase,
      "due",
    );
    expect(await app.isVisible()).toBe(false);
    await app.tray("open");
    await expect(app.dialog()).toBeDisplayed();
  });
});
