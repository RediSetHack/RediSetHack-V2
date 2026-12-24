import { Card } from "@/components/neo";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-4xl neo-page min-w-0 wrap-anywhere p-4 sm:p-10">
      <Card role="status">Loading quests…</Card>
    </div>
  );
}
