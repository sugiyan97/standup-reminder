import type { ComponentProps } from "react";

interface Props extends ComponentProps<"button"> {
  variant?: "primary" | "secondary" | "ghost";
}

export function Button({ variant = "secondary", className = "", ...props }: Props) {
  // macOS の WebKit は、tabIndex を書かないとボタンを Tab で選べない。
  return <button tabIndex={0} className={`btn btn-${variant} ${className}`} {...props} />;
}
