import { Alert, Blob, Breadcrumb, Star, Tag } from "@/components/neo";
import { Check, Lock, Play } from "lucide-react";
import { Retry } from "./retry";

export function Catalog({
  title,
  items,
  children,
}: {
  title: string;
  items?: { label: string; href?: string }[];
  children: React.ReactNode;
}) {
  return (
    <section className="neo-page mx-auto max-w-5xl space-y-6 pb-10 wrap-anywhere">
      {items && <Breadcrumb items={items} />}
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-4xl sm:text-6xl">{title.toLowerCase()}</h1>
        <div className="relative shrink-0">
          <Blob className="w-14 sm:w-20" />
          <Star className="absolute -left-3 top-0 w-10 sm:w-14" />
        </div>
      </header>
      {children}
    </section>
  );
}

export function LoadError({ message }: { message: string }) {
  return (
    <Alert className="flex flex-wrap items-center justify-between gap-4">
      {message}
      <Retry />
    </Alert>
  );
}

export function StageStatus({ status }: { status: string }) {
  const Icon =
    status === "locked" ? Lock : status === "completed" ? Check : Play;
  return (
    <Tag
      className={
        status === "locked"
          ? "bg-(--neo-surface)"
          : status === "completed"
            ? "bg-(--neo-teal)"
            : undefined
      }
    >
      <Icon size={16} aria-hidden />
      {status}
    </Tag>
  );
}
