import { Component, type ReactNode } from "react";
import { text } from "../lib/text";
import { Button } from "./Button";

/** 画面の不具合で真っ白になるのを防ぎ、内容と戻る方法を示す。 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? "unknown error" };
  }

  render() {
    if (this.state.error === null) return this.props.children;
    return (
      <div
        role="alert"
        className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center"
      >
        <p className="text-title font-semibold">{text.crashed}</p>
        <p className="text-note break-all text-text-2 select-text">{String(this.state.error)}</p>
        <Button variant="primary" onClick={() => location.reload()}>
          {text.reload}
        </Button>
      </div>
    );
  }
}
