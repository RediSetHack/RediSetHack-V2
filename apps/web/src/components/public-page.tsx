import type { ReactNode } from "react";
import { MinimalHeader } from "./app-shell";
import { Blob, Star } from "./neo";

export function Decorations() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <Star className="absolute top-24 left-[3%] size-12 xl:size-20" />
      <Blob className="absolute top-24 -right-6 size-14 lg:top-32 lg:size-48" />
      <Blob className="absolute bottom-0 -left-10 size-20 xl:bottom-[12%] xl:size-36 fill-(--neo-teal)" />
      <Star className="absolute right-[3%] bottom-0 size-10 xl:bottom-[8%] xl:size-16" />
    </div>
  );
}

export function PublicPage({
  children,
  header = true,
}: {
  children: ReactNode;
  header?: boolean;
}) {
  return (
    <div className="neo-page public-page relative isolate flex min-h-screen flex-col">
      <Decorations />
      {header && <MinimalHeader />}
      <main className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-12 wrap-anywhere">
        {children}
      </main>
    </div>
  );
}
