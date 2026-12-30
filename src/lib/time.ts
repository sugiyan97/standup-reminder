export const MIN_MINUTES = 1;
export const MAX_MINUTES = 240;

const pad = (n: number) => String(n).padStart(2, "0");

/** 秒を `分:秒` にする。1 時間以上も分で表す。 */
export const formatRemaining = (secs: number) => `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}`;

/** この端末の時刻で `時:分` にする。 */
export const formatClock = (date: Date) => `${date.getHours()}:${pad(date.getMinutes())}`;

/** 入力された分。使えない値なら `null`。 */
export function parseMinutes(input: string): number | null {
  if (!/^\d+$/.test(input.trim())) return null;
  const minutes = Number(input);
  return minutes >= MIN_MINUTES && minutes <= MAX_MINUTES ? minutes : null;
}
