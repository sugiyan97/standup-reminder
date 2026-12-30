import { expect, test } from "vitest";
import { formatClock, formatRemaining, parseMinutes } from "./time";

test("残り時間は分と秒で表す", () => {
  expect(formatRemaining(0)).toBe("00:00");
  expect(formatRemaining(65)).toBe("01:05");
  expect(formatRemaining(7200)).toBe("120:00");
});

test("時刻はこの端末の時刻で表す", () => {
  expect(formatClock(new Date(2026, 0, 1, 9, 5))).toBe("9:05");
});

test("使える分だけを受け取る", () => {
  expect(["1", "45", " 240 "].map(parseMinutes)).toEqual([1, 45, 240]);
  for (const input of ["", "0", "241", "-5", "1.5", "1e2", "abc"])
    expect(parseMinutes(input)).toBeNull();
});
