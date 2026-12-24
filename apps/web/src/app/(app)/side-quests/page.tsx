import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import {
  getSideQuest,
  getSideQuests,
  type SideQuest,
  type SideQuestListItem,
} from "@/lib/api-client";
import { SideQuestDetail, SideQuestList } from "@/components/side-quests";

export default async function SideQuestsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ quest?: string }> }>) {
  const { quest } = await searchParams;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const { getToken } = await auth();
  const token = (await getToken()) ?? "";
  const id = Number(quest) > 0 ? Number(quest) : undefined;

  if (id) {
    let detail: SideQuest | null = null;
    try {
      detail = await getSideQuest(apiUrl, token, id);
    } catch {
      detail = null;
    }
    return (
      <div className="neo-page mx-auto w-full max-w-4xl flex-1 space-y-4 p-4 sm:p-10">
        <Link href="/side-quests" className="neo-button neo-press neo-ghost">
          <ChevronLeft aria-hidden="true" className="size-3" /> all side quests
        </Link>
        <SideQuestDetail detail={detail} error={detail === null} />
      </div>
    );
  }

  let quests: SideQuestListItem[] | null = null;
  try {
    quests = await getSideQuests(apiUrl, token);
  } catch {
    quests = null;
  }

  return (
    <div className="neo-page mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-10">
      <header>
        <h1 className="text-4xl sm:text-5xl">side quests</h1>
        <p className="mt-2">
          Optional objectives. The main story never waits on them.
        </p>
      </header>
      <SideQuestList quests={quests} error={quests === null} />
    </div>
  );
}
