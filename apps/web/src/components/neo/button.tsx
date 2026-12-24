import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
export function Button({
  variant = "primary",
  loading,
  disabled,
  className,
  type = "button",
  children,
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "ghost" | "pill" | "danger";
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={cn("neo-button neo-press", "neo-" + variant, className)}
    >
      {children}
      {loading && "…"}
    </button>
  );
}
