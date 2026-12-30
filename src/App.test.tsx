import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import type { Settings, Timer } from "./lib/api";

const { invoke, playChime, events } = vi.hoisted(() => ({
  invoke: vi.fn<(command: string, args?: unknown) => Promise<unknown>>(),
  playChime: vi.fn(),
  events: { emit: undefined as unknown as (timer: Timer) => void },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: async (_: string, handler: (event: { payload: Timer }) => void) => {
    events.emit = (payload) => handler({ payload });
    return () => {};
  },
}));
vi.mock("./lib/chime", () => ({ playChime }));

const idle: Timer = { phase: "idle", remainingSecs: 2400, totalSecs: 2400 };
const due: Timer = { phase: "due", remainingSecs: 0, totalSecs: 2400 };
let saved: Settings;
let first: Timer;

beforeEach(() => {
  saved = { intervalMinutes: 40, sound: true, bringToFront: true };
  first = idle;
  // jsdom の版によっては <dialog> の命令がない。
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  invoke.mockImplementation(async (command) => {
    if (command === "get_timer") return first;
    if (command === "get_settings") return saved;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const emit = (timer: Timer) => act(async () => events.emit(timer));
const sent = () => invoke.mock.calls.map(([name]) => name).filter((n) => !n.startsWith("get_"));

test("時間になった瞬間だけ音を鳴らす", async () => {
  render(<App />);
  await screen.findByText("停止中");
  await emit({ ...idle, phase: "running", remainingSecs: 1 });
  expect(playChime).not.toHaveBeenCalled();
  await emit(due);
  await emit(due);
  expect(playChime).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
});

test("音をオフにしていれば鳴らさない", async () => {
  saved.sound = false;
  render(<App />);
  await screen.findByText("停止中");
  await emit(due);
  expect(playChime).not.toHaveBeenCalled();
});

test("時間になったあとで画面を開いても、鳴らし直さない", async () => {
  first = due;
  render(<App />);
  await screen.findByRole("alertdialog");
  expect(playChime).not.toHaveBeenCalled();
});

test("打っている途中のキーは無視し、手が止まってから受け付ける", async () => {
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  render(<App />);
  await screen.findByText("停止中");
  await emit(due);
  const snooze = screen.getByText("5 分後にもう一度");
  expect(snooze).toHaveFocus();
  // fireEvent は、取り消されたイベントに false を返す。
  for (const [time, key] of [
    [100, "Enter"],
    [800, " "],
    [1500, "Escape"],
  ] as const) {
    clock.mockReturnValue(time);
    expect(fireEvent.keyDown(snooze, { key })).toBe(false);
  }
  expect(sent()).toEqual([]);
  clock.mockReturnValue(2400);
  expect(fireEvent.keyDown(snooze, { key: "Enter" })).toBe(true);
  await act(async () => void fireEvent.keyDown(snooze, { key: "Escape" }));
  expect(sent()).toEqual(["reset"]);
  clock.mockRestore();
});

test("Tab は、知らせのボタンの間だけを回る", async () => {
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  render(<App />);
  await screen.findByText("停止中");
  await emit(due);
  clock.mockReturnValue(1000);
  const tab = (shiftKey = false) => {
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey });
    return document.activeElement?.textContent;
  };
  expect([tab(), tab(), tab()]).toEqual(["タイマーを止める", "次を始める", "5 分後にもう一度"]);
  expect([tab(true), tab(true)]).toEqual(["次を始める", "タイマーを止める"]);
  clock.mockRestore();
});

test("残り 5 分を切ったら色を変え、経過時間も示す", async () => {
  render(<App />);
  await screen.findByText("停止中");
  await emit({ ...idle, phase: "running", remainingSecs: 300 });
  expect(screen.getByTestId("ring")).toHaveAttribute("data-soon", "false");
  await emit({ ...idle, phase: "running", remainingSecs: 299 });
  expect(screen.getByTestId("ring")).toHaveAttribute("data-soon", "true");
  expect(screen.getByTestId("elapsed")).toHaveTextContent("経過 35:01 / 40:00");
});

test("間隔の保存が終わってから開始する", async () => {
  render(<App />);
  const input = await screen.findByLabelText("お知らせの間隔");
  let finish = () => {};
  invoke.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
  fireEvent.change(input, { target: { value: "25" } });
  fireEvent.click(screen.getByText("開始"));
  await act(async () => {});
  expect(sent()).toEqual(["set_settings"]);
  await act(async () => finish());
  expect(sent()).toEqual(["set_settings", "start"]);
});

test("使えない間隔は保存せず、欄を離れたら元に戻す", async () => {
  render(<App />);
  const input = await screen.findByLabelText("お知らせの間隔");
  fireEvent.change(input, { target: { value: "" } });
  fireEvent.change(input, { target: { value: "999" } });
  expect(sent()).toEqual([]);
  fireEvent.blur(input);
  expect(input).toHaveValue(40);
});

test("保存できなければ、知らせて元の設定に戻す", async () => {
  render(<App />);
  const box = await screen.findByLabelText("音を鳴らす");
  invoke.mockRejectedValueOnce("disk full");
  await act(async () => fireEvent.click(box));
  expect(screen.getByRole("alert")).toHaveTextContent("disk full");
  expect(box).toBeChecked();
});
