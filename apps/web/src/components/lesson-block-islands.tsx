"use client";

import { useState } from "react";
import { Button, Dialog } from "@/components/neo";

/**
 * The Lesson renderer stays a Server Component (Shiki highlighting happens
 * there and arrives as `html`). Only the pieces that need the browser live
 * here: the copy button, the image error fallback, and the unsupported-block
 * dialog.
 */

export function CopyButton({ content }: Readonly<{ content: string }>) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(content);
          setCopied(true);
          setFailed(false);
        } catch {
          setFailed(true);
        }
      }}
    >
      {failed ? "copy failed" : copied ? "copied" : "copy"}
    </Button>
  );
}

export function ImageWithFallback({
  url,
  alt,
}: Readonly<{ url: string; alt: string }>) {
  const [failed, setFailed] = useState(false);
  if (failed || !url) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="neo-card neo-flat text-center"
      >
        {alt || "Image unavailable"}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin-controlled image hosts; remote patterns unknown
    <img
      src={url}
      alt={alt}
      className="mx-auto h-auto max-w-full rounded-(--neo-radius-md)"
      ref={(el) => {
        // A cached or already-failed image can finish (or fail) before React
        // hydrates, so `onError` never fires — check the settled state on mount.
        if (el?.complete && el.naturalWidth === 0) setFailed(true);
      }}
      onError={() => setFailed(true)}
    />
  );
}

export function UnsupportedBlockDialog() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog open={open} onOpenChange={setOpen} title="unsupported">
      This content type isn&apos;t supported yet.
    </Dialog>
  );
}
