import { useState } from "react";
import type { Settings } from "../lib/api";
import { text } from "../lib/text";
import { MAX_MINUTES, MIN_MINUTES, parseMinutes } from "../lib/time";

interface Props {
  settings: Settings;
  /** 進行中の回があり、間隔の変更が次の回からになる。 */
  inProgress: boolean;
  onChange: (settings: Settings) => void;
}

export function SettingsForm({ settings, inProgress, onChange }: Props) {
  // 入力の途中（空欄など）の間だけ、保存済みの値とは別に持つ。
  const [draft, setDraft] = useState<string | null>(null);

  const editMinutes = (input: string) => {
    setDraft(input);
    const intervalMinutes = parseMinutes(input);
    if (intervalMinutes !== null && intervalMinutes !== settings.intervalMinutes)
      onChange({ ...settings, intervalMinutes });
  };

  return (
    <section aria-labelledby="settings" className="w-full border-t px-6 pt-4 pb-5">
      <h2 id="settings" className="mb-2 font-semibold">
        {text.settings}
      </h2>
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor="interval">{text.interval}</label>
          <span className="flex items-center gap-2">
            <input
              id="interval"
              type="number"
              required
              min={MIN_MINUTES}
              max={MAX_MINUTES}
              className="field w-20 text-right tabular-nums"
              value={draft ?? settings.intervalMinutes}
              onChange={(e) => editMinutes(e.target.value)}
              onBlur={() => setDraft(null)}
            />
            {text.minutes}
          </span>
        </div>
        {/* 開始したときに画面が動かないよう、出さない間も場所を取っておく。 */}
        <p className={`text-note text-text-2 ${inProgress ? "" : "invisible"}`}>
          {text.intervalNextCycle}
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            tabIndex={0}
            checked={settings.sound}
            onChange={(e) => onChange({ ...settings, sound: e.target.checked })}
          />
          {text.sound}
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            tabIndex={0}
            checked={settings.bringToFront}
            onChange={(e) => onChange({ ...settings, bringToFront: e.target.checked })}
          />
          {text.bringToFront}
        </label>
      </div>
      <p className="mt-4 text-note text-text-2">{text.staysInTray}</p>
    </section>
  );
}
