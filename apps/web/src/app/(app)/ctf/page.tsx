import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { ChevronLeft } from "lucide-react";
import { CtfChallengeView } from "@/components/ctf-challenge";
import { CtfChallengeList } from "@/components/ctf-challenge-list";
import { getCtfChallenges, type CtfSummary } from "@/lib/api-client";

export default async function CtfPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ challenge?: string }> }>) {
  const { challenge } = await searchParams;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const id = Number(challenge) > 0 ? Number(challenge) : undefined;
  if (id) {
    return (
      <div className="neo-page mx-auto w-full max-w-4xl flex-1 space-y-4 p-4 sm:p-10">
        <Link href="/ctf" className="neo-button neo-press neo-ghost">
          <ChevronLeft aria-hidden="true" className="size-3" /> all challenges
        </Link>
        <CtfChallengeView apiUrl={apiUrl} challengeId={id} />
      </div>
    );
  }

  const { getToken } = await auth();
  let challenges: CtfSummary[] | null = null;
  try {
    challenges = await getCtfChallenges(apiUrl, (await getToken()) ?? "");
  } catch {
    challenges = null;
  }

  return (
    <div className="neo-page mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-10">
      <header className="space-y-2">
        <h1 className="text-4xl">ctf</h1>
        <p>Capture the flag. Solve a challenge to earn XP.</p>
      </header>
      <CtfChallengeList challenges={challenges} error={challenges === null} />
    </div>
  );
}
