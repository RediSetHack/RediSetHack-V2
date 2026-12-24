"use client";
import { Button } from "@/components/neo";
import { useRouter } from "next/navigation";
export function Retry() {
  const router = useRouter();
  return (
    <Button variant="ghost" onClick={() => router.refresh()}>
      try again
    </Button>
  );
}
