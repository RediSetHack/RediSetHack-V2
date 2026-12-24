import { auth } from "@clerk/nextjs/server";
import { QuestList } from "@/components/quest-list";

import { getQuests, type Quest } from "@/lib/api-client";

// The parent (app)/layout.tsx already redirects unauthenticated learners to
// /sign-in before this page renders, so no auth guard is needed here.
export default async function QuestsPage() {
  const { getToken } = await auth();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const token = await getToken();

  let quests: Quest[] | null = null;
  let error = false;
  try {
    quests = await getQuests(apiUrl, token ?? "");
  } catch {
    error = true;
  }

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 space-y-6 neo-page min-w-0 wrap-anywhere p-4 sm:p-10">
      <header>
        <h1 className="text-4xl sm:text-5xl">quests</h1>
        <p className="mt-2">
          Timed quizzes. Earn XP the first time you pass each quest.
        </p>
      </header>
      <QuestList quests={quests} error={error} />
    </div>
  );
}
