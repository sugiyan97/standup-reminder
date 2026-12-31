import type { Phase, Timer } from "../lib/api";
import { text } from "../lib/text";
import { formatClock, formatRemaining } from "../lib/time";

const RADIUS = 92;
const LENGTH = 2 * Math.PI * RADIUS;
/** 残りがこれを下回ったら、色を変えて知らせる。 */
const SOON_SECS = 5 * 60;

const tones: Record<Phase | "soon", string> = {
  idle: "text-text-2",
  running: "text-accent-text",
  soon: "text-warning",
  paused: "text-paused",
  due: "text-warning",
};

/** 残り時間と、その割合を示す輪。 */
export function TimerRing({ timer }: { timer: Timer }) {
  const { phase, remainingSecs, totalSecs } = timer;
  const ratio = remainingSecs / totalSecs;
  const soon = phase === "running" && remainingSecs < SOON_SECS;
  const tone = tones[soon ? "soon" : phase];
  return (
    <div className="flex flex-col items-center gap-2">
      <div className={`relative size-ring ${tone}`} data-testid="ring" data-soon={soon}>
        <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="100" cy="100" r={RADIUS} className="fill-none stroke-line" strokeWidth="10" />
          {ratio > 0 && (
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              className={`fill-none stroke-current ${phase === "running" ? "ring-moving" : ""}`}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={LENGTH}
              strokeDashoffset={LENGTH * (1 - ratio)}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {/* 毎秒の変化は読み上げず、状態が変わったときだけ伝える。 */}
          <p role="status" className="font-medium">
            {text.phase[phase]}
          </p>
          <p
            role="timer"
            aria-live="off"
            data-testid="remaining"
            className={`text-timer font-semibold tabular-nums ${soon ? "" : "text-text"}`}
          >
            {formatRemaining(remainingSecs)}
          </p>
          <p className="h-5 text-note text-text-2">
            {phase === "running" &&
              text.alarmAt(formatClock(new Date(Date.now() + remainingSecs * 1000)))}
          </p>
        </div>
      </div>
      <p className="text-note text-text-2 tabular-nums" data-testid="elapsed">
        {text.elapsed(formatRemaining(totalSecs - remainingSecs), formatRemaining(totalSecs))}
      </p>
    </div>
  );
}
