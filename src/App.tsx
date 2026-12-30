import { useEffect, useState } from "react";
import { Button } from "./components/Button";
import { DueDialog } from "./components/DueDialog";
import { SettingsForm } from "./components/SettingsForm";
import { TimerRing } from "./components/TimerRing";
import { api, type Settings } from "./lib/api";
import { playChime } from "./lib/chime";
import { text } from "./lib/text";
import { useTimer } from "./lib/useTimer";

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useTimer(() => {
    if (settings?.sound) void playChime();
  });

  useEffect(() => {
    void api.getSettings().then(setSettings);
  }, []);

  if (!timer || !settings) return null;

  const act = (action: () => Promise<void>) => () => {
    action().then(
      () => setError(null),
      (e) => setError(text.failed(String(e))),
    );
  };

  const changeSettings = (next: Settings) => {
    setSettings(next);
    if (next.sound && !settings.sound) void playChime();
    api.setSettings(next).then(
      () => setError(null),
      async (e) => {
        setError(text.saveFailed(String(e)));
        setSettings(await api.getSettings());
      },
    );
  };

  const { phase } = timer;
  return (
    <div className="flex min-h-full flex-col items-center">
      {error && (
        <div role="alert" className="flex w-full items-start gap-2 bg-danger-soft px-4 py-2">
          <span className="grow text-danger">{error}</span>
          <button tabIndex={0} className="link text-danger" onClick={() => setError(null)}>
            {text.dismiss}
          </button>
        </div>
      )}
      <main className="flex grow flex-col items-center justify-center gap-5 py-6">
        <TimerRing timer={timer} />
        <div className="flex gap-2">
          {/* 状態ごとに別のボタンにすると、押したあとにフォーカスが外れる。 */}
          <Button
            variant={phase === "running" ? "secondary" : "primary"}
            className="min-w-28"
            onClick={act(phase === "running" ? api.pause : api.start)}
          >
            {phase === "running" ? text.pause : phase === "paused" ? text.resume : text.start}
          </Button>
          <Button className="min-w-28" disabled={phase === "idle"} onClick={act(api.reset)}>
            {text.reset}
          </Button>
        </div>
      </main>
      <SettingsForm settings={settings} inProgress={phase !== "idle"} onChange={changeSettings} />
      {phase === "due" && (
        <DueDialog onNext={act(api.start)} onSnooze={act(api.snooze)} onFinish={act(api.reset)} />
      )}
    </div>
  );
}
