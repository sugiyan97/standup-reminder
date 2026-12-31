import { useEffect, useEffectEvent, useRef } from "react";
import { text } from "../lib/text";
import { Button } from "./Button";

/** キーがこの間押されなければ、打っている途中ではないとみなす。 */
export const QUIET_MS = 800;

interface Props {
  onNext: () => void;
  onSnooze: () => void;
  onFinish: () => void;
}

/** 時間になったことを知らせ、次にどうするかを選んでもらう。 */
export function DueDialog({ onNext, onSnooze, onFinish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const snooze = useRef<HTMLButtonElement>(null);
  const finish = useEffectEvent(onFinish);

  useEffect(() => {
    dialog.current?.showModal();
    snooze.current?.focus();

    // 別のアプリで入力している最中に手前へ出ることがある。打ったキーで
    // ボタンを押さないよう、手が止まるまでキーを受け付けない。
    let quietFrom = performance.now();
    let typing = true;
    const onKey = (event: KeyboardEvent) => {
      const now = performance.now();
      if (typing && now - quietFrom < QUIET_MS) {
        quietFrom = now;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      typing = false;
      if (event.type !== "keydown") return;
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      } else if (event.key === "Tab") {
        // ボタンの間だけを回る。
        event.preventDefault();
        const buttons = [...dialog.current!.querySelectorAll("button")];
        const step = event.shiftKey ? -1 : 1;
        const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = from < 0 ? 0 : (from + step + buttons.length) % buttons.length;
        buttons[next].focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("keyup", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("keyup", onKey, true);
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby="due-title"
      aria-describedby="due-body"
      className="m-auto w-76 max-w-full rounded-panel border bg-bg p-6 text-center text-text shadow-panel"
      // Esc は上で扱う。
      onCancel={(e) => e.preventDefault()}
    >
      <h2 id="due-title" className="text-title font-semibold">
        {text.phase.due}
      </h2>
      <p id="due-body" className="mt-2 mb-5 text-text-2">
        {text.dueBody}
      </p>
      <div className="flex flex-col gap-2">
        <Button variant="primary" onClick={onNext}>
          {text.next}
        </Button>
        <Button ref={snooze} onClick={onSnooze}>
          {text.snooze}
        </Button>
        <Button variant="ghost" onClick={onFinish}>
          {text.finish}
        </Button>
      </div>
    </dialog>
  );
}
