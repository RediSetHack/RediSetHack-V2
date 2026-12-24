import Link from "next/link";
import { Card } from "@/components/neo";
export function QuestResultNotFound() {
  return (
    <Card role="alert">
      <h1 className="text-2xl">result not found</h1>
      <p className="my-4">
        This result does not exist, or it is not available for your account.
      </p>
      <Link href="/quests" className="neo-button neo-primary neo-press">
        Back to quests
      </Link>
    </Card>
  );
}
