import type { Timer } from "../lib/api";
import { text } from "../lib/text";
import { formatClock, formatRemaining } from "../lib/time";

const RADIUS = 92;
const LENGTH = 2 * Math.PI * RADIUS;

/** 残り時間と、その割合を示す輪。 */
export function TimerRing({ timer }: { timer: Timer }) {
  const { phase, remainingSecs, totalSecs } = timer;
  const ratio = remainingSecs / totalSecs;
  return (
    <div className="relative size-56">
      <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="100" cy="100" r={RADIUS} className="fill-none stroke-line" strokeWidth="10" />
        {ratio > 0 && (
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            className={`fill-none ${phase === "running" ? "stroke-accent" : "stroke-text-2"}`}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - ratio)}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {/* 毎秒の変化は読み上げず、状態が変わったときだけ伝える。 */}
        <p role="status" className="text-text-2">
          {text.phase[phase]}
        </p>
        <p
          role="timer"
          data-testid="remaining"
          className={`font-semibold tabular-nums ${totalSecs >= 6000 ? "text-5xl" : "text-[56px]"} leading-tight`}
        >
          {formatRemaining(remainingSecs)}
        </p>
        <p className="h-5 text-xs text-text-2">
          {phase === "running" &&
            text.alarmAt(formatClock(new Date(Date.now() + remainingSecs * 1000)))}
        </p>
      </div>
    </div>
  );
}
