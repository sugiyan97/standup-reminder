import { useEffect, useEffectEvent, useState } from "react";
import { api, type Timer } from "./api";

/** Rust 側のタイマーの状態。`onDue` は、時間になった瞬間に一度だけ呼ぶ。 */
export function useTimer(onDue: () => void): Timer | null {
  const [timer, setTimer] = useState<Timer | null>(null);
  const due = useEffectEvent(onDue);

  useEffect(() => {
    let active = true;
    let latest: Timer | null = null;
    const unlisten = api.onTimer((next) => {
      if (!active) return;
      if (next.phase === "due" && latest?.phase !== "due") due();
      latest = next;
      setTimer(next);
    });
    void unlisten
      .then(() => api.getTimer())
      .then((first) => {
        // 先にイベントが届いていれば、そちらのほうが新しい。
        if (!active || latest) return;
        latest = first;
        setTimer(first);
      });
    return () => {
      active = false;
      void unlisten.then((stop) => stop());
    };
  }, []);

  return timer;
}
