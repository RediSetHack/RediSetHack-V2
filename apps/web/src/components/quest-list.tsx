"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMmSs } from "@/lib/format";
import type { Quest } from "@/lib/api-client";
import {
  bestResultLabel,
  filterQuests,
  QUEST_FILTERS,
  questOutcome,
  startQuestConfirmCopy,
  type QuestFilter,
} from "@/lib/quest-list";
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Tag,
  XPPill,
} from "@/components/neo";
/** The filter tabs, controlled by the caller so the active tab is testable. */
export function QuestFilterTabs({
  filter,
  onChange,
}: Readonly<{ filter: QuestFilter; onChange: (filter: QuestFilter) => void }>) {
  return (
    <fieldset className="flex flex-wrap gap-3 min-w-0 border-0 p-0">
      <legend className="sr-only">Filter quests</legend>
      {QUEST_FILTERS.map((option) => (
        <Button
          key={option.id}
          aria-pressed={filter === option.id}
          onClick={() => onChange(option.id)}
          variant={filter === option.id ? "primary" : "ghost"}
          className="px-3"
        >
          {option.label}
        </Button>
      ))}
    </fieldset>
  );
}

/** The start-confirmation copy, split out so it can be asserted on its own. */
export function StartQuestDialogBody({ quest }: Readonly<{ quest: Quest }>) {
  return <span>{startQuestConfirmCopy(quest).message}</span>;
}

function StartQuestDialog({ quest }: Readonly<{ quest: Quest }>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const copy = startQuestConfirmCopy(quest);

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        Start quiz
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={copy.title.toLowerCase()}
        message={<StartQuestDialogBody quest={quest} />}
        confirmLabel="Start quest"
        cancelLabel="Cancel"
        onConfirm={() => router.push(`/quests/${quest.id}/session`)}
      />
    </>
  );
}

function QuestCard({ quest }: Readonly<{ quest: Quest }>) {
  const outcome = questOutcome(quest);

  return (
    <li>
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="text-2xl">{quest.title}</h2>
          {quest.initialAssessment && <Tag>Initial assessment</Tag>}
        </div>
        {quest.description && (
          <p className="text-sm font-bold text-(--neo-muted)">
            {quest.description}
          </p>
        )}
        <dl className="mt-3 flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center gap-1 text-[13px] font-bold">
            <dt className="sr-only">Time limit</dt>
            <dd className="inline-flex items-center gap-1">
              <Clock aria-hidden="true" className="size-4" />
              {formatMmSs(quest.timeLimitSeconds)}
            </dd>
          </div>
          <div>
            <dt className="sr-only">Passing score</dt>
            <dd>Pass {quest.passingScore}%</dd>
          </div>
          <div>
            <dt className="sr-only">XP reward</dt>
            <dd>
              <XPPill xp={quest.xpReward} />
            </dd>
          </div>
          <div>
            <dt className="sr-only">Best Result</dt>
            <dd>
              <Tag
                className={cn(
                  outcome === "passed" && "bg-(--neo-teal)",
                  outcome === "not-passed" && "bg-(--neo-pink)",
                )}
              >
                {bestResultLabel(quest)}
              </Tag>
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex items-center justify-end">
          {quest.lockReason ? (
            <output className="block text-sm font-bold text-(--neo-muted)">
              {quest.lockReason}
            </output>
          ) : (
            <StartQuestDialog quest={quest} />
          )}
        </div>
      </Card>
    </li>
  );
}

export function QuestList({
  quests,
  error,
}: Readonly<{
  quests: Quest[] | null;
  error: boolean;
}>) {
  const [filter, setFilter] = useState<QuestFilter>("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(
    () => filterQuests(quests ?? [], filter, search),
    [quests, filter, search],
  );

  if (error || !quests) {
    return (
      <Alert>
        Quests could not be loaded. Please try again later.{" "}
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </Alert>
    );
  }

  if (quests.length === 0) {
    return <Card>No Quests available.</Card>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <QuestFilterTabs filter={filter} onChange={setFilter} />
        <Input
          label={<span className="sr-only">Search quests</span>}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search quests…"
          aria-label="Search quests"
          className="max-w-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>No quests match your filter.</Card>
      ) : (
        <ul className="neo-stagger space-y-4">
          {filtered.map((quest) => (
            <QuestCard key={quest.id} quest={quest} />
          ))}
        </ul>
      )}
    </div>
  );
}
