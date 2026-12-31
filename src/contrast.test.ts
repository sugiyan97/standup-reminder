import { expect, test } from "vitest";
import css from "./index.css?raw";

const [light, dark] = [...css.matchAll(/:root \{([^}]*)\}/g)].map(([, body]) =>
  Object.fromEntries([...body.matchAll(/--([\w-]+): (#\w{6});/g)].map(([, k, v]) => [k, v])),
);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test.each([
  ["ライト", light],
  ["ダーク", dark],
])("%sの文字は WCAG AA（4.5:1）を満たす", (_, colors) => {
  const pairs = [
    ["text", "bg"],
    ["text-2", "bg"],
    ["accent-text", "bg"],
    ["warning", "bg"],
    ["paused", "bg"],
    ["text", "hover"],
    ["text-2", "hover"],
    ["danger", "danger-soft"],
  ].map(([fg, bg]) => [`${fg}/${bg}`, contrast(colors[fg], colors[bg])] as const);
  for (const bg of ["accent", "accent-strong"])
    pairs.push([`white/${bg}`, contrast("#ffffff", colors[bg])]);
  expect(pairs.filter(([, ratio]) => !(ratio >= 4.5))).toEqual([]);
});
