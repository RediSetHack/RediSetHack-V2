import { Button } from "./button";
export { Button };
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
export { Dialog, ConfirmDialog } from "./dialog";

export function Card({
  flat,
  className,
  ...props
}: ComponentProps<"div"> & { flat?: boolean }) {
  return (
    <div {...props} className={cn("neo-card", flat && "neo-flat", className)} />
  );
}

type Labelled = { label: ReactNode };
export function Input({
  label,
  className,
  ...props
}: ComponentProps<"input"> & Labelled) {
  return (
    <label className="neo-field">
      {label}
      <input {...props} className={cn("neo-control neo-press", className)} />
    </label>
  );
}
export function Textarea({
  label,
  className,
  ...props
}: ComponentProps<"textarea"> & Labelled) {
  return (
    <label className="neo-field">
      {label}
      <textarea {...props} className={cn("neo-control neo-press", className)} />
    </label>
  );
}
export function Select({
  label,
  className,
  ...props
}: ComponentProps<"select"> & Labelled) {
  return (
    <label className="neo-field">
      {label}
      <select {...props} className={cn("neo-control neo-press", className)} />
    </label>
  );
}
type ChoiceProps = Omit<ComponentProps<"input">, "type"> & Labelled;
function Choice({
  type,
  label,
  className,
  ...props
}: ChoiceProps & { type: "radio" | "checkbox" }) {
  return (
    <label className={cn("neo-choice neo-press", className)}>
      <input {...props} type={type} />
      {label}
    </label>
  );
}
export function Checkbox(props: ChoiceProps) {
  return <Choice {...props} type="checkbox" />;
}
export function RadioCard(props: ChoiceProps) {
  return <Choice {...props} type="radio" />;
}

export function Tag({ className, ...props }: ComponentProps<"span">) {
  return <span {...props} className={cn("neo-tag", className)} />;
}
export function XPPill({ xp }: { xp: number }) {
  return <Tag className="neo-xp">{xp} XP</Tag>;
}
export function IconBox({ className, ...props }: ComponentProps<"span">) {
  return <span {...props} className={cn("neo-icon", className)} />;
}
export function Avatar({ name, src }: { name: string; src?: string }) {
  return (
    <span
      role="img"
      aria-label={name}
      className="neo-avatar"
      style={src ? { backgroundImage: `url("${src}")` } : undefined}
    >
      {!src && name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}
export function Progress({
  label,
  max = 100,
  className,
  ...props
}: ComponentProps<"progress"> & { label: string }) {
  return (
    <progress
      {...props}
      aria-label={label}
      max={max}
      className={cn("neo-progress", className)}
    />
  );
}
export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className="neo-table">
      <table {...props} className={cn("w-full", className)} />
    </div>
  );
}
export function Alert({ className, ...props }: ComponentProps<"div">) {
  return <div role="alert" {...props} className={cn("neo-alert", className)} />;
}
export function Toast({
  children,
  onDismiss,
}: {
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div role="status" className="neo-toast">
      {children}
      {onDismiss && (
        <Button variant="ghost" aria-label="Dismiss" onClick={onDismiss}>
          ×
        </Button>
      )}
    </div>
  );
}
export function Breadcrumb({
  items,
}: {
  items: readonly { label: string; href?: string }[];
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="neo-crumbs">
        {items.map(({ label, href }, i) => (
          <li key={href ?? label}>
            {i > 0 && <span aria-hidden>/</span>}
            {href && i < items.length - 1 ? (
              <Link href={href} className="neo-button neo-ghost neo-press">
                {label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? "page" : undefined}>
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
export function Star({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 80 80"
      width="64"
      {...props}
      className={cn("neo-star", className)}
    >
      <path d="M40 3 48 23 67 13 57 32 77 40 57 48 67 67 48 57 40 77 32 57 13 67 23 48 3 40 23 32 13 13 32 23Z" />
    </svg>
  );
}
export function Blob({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 80 80"
      width="80"
      {...props}
      className={cn("neo-blob", className)}
    >
      <path d="M5 31C13 5 28 20 43 8S82 27 73 49 49 80 26 71 0 52 5 31Z" />
    </svg>
  );
}
