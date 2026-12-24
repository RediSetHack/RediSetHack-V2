"use client";
import { useRouter } from "next/navigation";
import { Button } from "./neo";
export function RetryButton() {
  const router = useRouter();
  return (
    <Button variant="ghost" onClick={() => router.refresh()}>
      try again
    </Button>
  );
}
