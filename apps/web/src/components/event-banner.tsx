"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { DailyEvent } from "@/lib/api-client";
import { Button, Card, Tag } from "@/components/neo";

function dismissalKey(): string {
  return `rsh-event-dismissed-${new Date().toISOString().slice(0, 10)}`;
}

function isDismissedToday(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(dismissalKey()) === "1";
  } catch {
    return false;
  }
}

export function EventBanner({
  event,
  error,
}: Readonly<{
  event: DailyEvent | null;
  error: boolean;
}>) {
  const [dismissed, setDismissed] = useState(isDismissedToday);

  if (error || !event || dismissed) {
    return null;
  }

  const isBonus = event.eventType === "bonus";

  return (
    <Card flat className="flex items-center justify-between gap-3 p-3">
      <div role="status" className="flex flex-wrap items-center gap-3">
        <Tag>
          {isBonus ? `bonus day ×${event.xpMultiplier} XP` : "normal day"}
        </Tag>
        <p>
          {isBonus
            ? `Today's Event: ×${event.xpMultiplier} XP — make it count!`
            : "Today's Event: a Normal day, no XP bonus."}
        </p>
      </div>
      <Button
        variant="ghost"
        className="px-3"
        aria-label="Dismiss today's event announcement"
        onClick={() => {
          setDismissed(true);
          try {
            if (typeof window !== "undefined") {
              window.localStorage.setItem(dismissalKey(), "1");
            }
          } catch {
            /* storage unavailable — dismissal stays in-memory */
          }
        }}
      >
        <X aria-hidden className="size-4" />
      </Button>
    </Card>
  );
}
