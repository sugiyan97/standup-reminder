import { useEffect, useRef } from "react";
import { text } from "../lib/text";

interface Props {
  onNext: () => void;
  onSnooze: () => void;
  onFinish: () => void;
}

/** 時間になったことを知らせ、次にどうするかを選んでもらう。 */
export function DueDialog({ onNext, onSnooze, onFinish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
    // 別のアプリで入力している最中に手前へ出ることがある。打ったキーで
    // ボタンを押してしまわないよう、ボタンではなく見出しから始める。
    heading.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby="due-title"
      aria-describedby="due-body"
      className="m-auto w-76 rounded-xl border bg-bg p-6 text-center text-text shadow-xl"
      onCancel={(e) => e.preventDefault()}
    >
      <h2 id="due-title" ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
        {text.phase.due}
      </h2>
      <p id="due-body" className="mt-2 mb-5 text-text-2">
        {text.dueBody}
      </p>
      <div className="flex flex-col gap-2">
        <button className="btn btn-primary" onClick={onNext}>
          {text.next}
        </button>
        <button className="btn" onClick={onSnooze}>
          {text.snooze}
        </button>
        <button className="btn border-transparent text-text-2" onClick={onFinish}>
          {text.finish}
        </button>
      </div>
    </dialog>
  );
}
