import Link from "next/link";
import { Check, Lock, Play, X } from "lucide-react";
import type { SideQuest, SideQuestListItem } from "@/lib/api-client";
import { requirementStateLabel, sideQuestStatusChip } from "@/lib/side-quests";
import { Alert, Card, Tag, XPPill } from "@/components/neo";
import { RetryButton } from "./retry-button";

/** Where an activity opens, per the Side Quest activity kind. */
const ACTIVITY_HREF = {
  ctf: "/ctf?challenge=",
  coding: "/codelab?activity=",
} as const;

function QuestSummary({
  quest,
  Heading,
}: Readonly<{ quest: SideQuestListItem | SideQuest; Heading: "h1" | "h2" }>) {
  const status = sideQuestStatusChip(quest.status);
  return (
    <>
      {" "}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading className="text-2xl lowercase">{quest.title}</Heading>
        <Tag
          className={
            status.chip === "completed"
              ? "bg-(--neo-teal)"
              : status.chip === "locked"
                ? "bg-(--neo-lavender)"
                : "bg-(--neo-yellow)"
          }
        >
          {status.label}
        </Tag>
      </div>
      <p className="text-sm font-bold">{quest.summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div>
          <span className="sr-only">XP reward</span>
          <XPPill xp={quest.xpReward} />
        </div>
      </div>
    </>
  );
}

/** One Side Quest as a card, with the reasons it stays locked. */
function SideQuestCard({ quest }: Readonly<{ quest: SideQuestListItem }>) {
  return (
    <li>
      <Card className="space-y-3 wrap-anywhere p-4 sm:p-6">
        <QuestSummary quest={quest} Heading="h2" />
        {quest.lockReasons.length > 0 && (
          <ul className="mt-3 space-y-1">
            {quest.lockReasons.map((reason) => (
              <li
                key={`${reason.type}-${reason.message}`}
                className="flex items-start gap-2 text-sm text-(--neo-muted)"
              >
                <Lock aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                <span>{reason.message}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex justify-end">
          <Link
            href={`/side-quests?quest=${quest.id}`}
            className="neo-button neo-press neo-primary"
          >
            open side quest
          </Link>
        </div>
      </Card>
    </li>
  );
}

/**
 * The Side Quest list. A locked Side Quest keeps its reasons on screen so the
 * learner can see what would unlock it.
 */
export function SideQuestList({
  quests,
  error,
}: Readonly<{ quests: SideQuestListItem[] | null; error: boolean }>) {
  if (error) {
    return (
      <Alert className="space-y-3">
        <p>Side Quests could not be loaded. Please try again later.</p>
        <RetryButton />
      </Alert>
    );
  }

  if (!quests || quests.length === 0) {
    return <Card role="status">No Side Quests yet.</Card>;
  }

  return (
    <ul className="neo-stagger space-y-5">
      {quests.map((quest) => (
        <SideQuestCard key={quest.id} quest={quest} />
      ))}
    </ul>
  );
}

/**
 * One Side Quest in detail. Every requirement states whether it is met, with
 * a check or an x icon next to the text.
 */
export function SideQuestDetail({
  detail,
  error,
}: Readonly<{ detail: SideQuest | null; error: boolean }>) {
  if (error || !detail) {
    return (
      <Alert className="space-y-3">
        <p>This Side Quest could not be loaded. Please try again later.</p>
        <RetryButton />
      </Alert>
    );
  }

  return (
    <Card className="space-y-3 wrap-anywhere p-4 sm:p-6">
      <QuestSummary quest={detail} Heading="h1" />
      {detail.requirements.length > 0 && (
        <ul className="mt-4 space-y-2">
          {detail.requirements.map((requirement) => (
            <li
              key={`${requirement.type}-${requirement.message}`}
              className="flex items-start gap-2 text-sm font-bold"
            >
              {requirement.met ? (
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 rounded-full bg-(--neo-teal)"
                />
              ) : (
                <X
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 rounded-full bg-(--neo-pink)"
                />
              )}
              <span className="flex flex-col">
                <span className="text-sm font-semibold">
                  {requirementStateLabel(requirement.met)}
                </span>
                <span>{requirement.message}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {detail.brief && <p className="mt-4 text-sm font-bold">{detail.brief}</p>}

      {detail.activity && (
        <div className="mt-4 flex justify-end">
          <Link
            href={`${ACTIVITY_HREF[detail.activity.type]}${detail.activity.id}`}
            className="neo-button neo-press neo-primary"
          >
            <Play aria-hidden="true" className="size-3" /> open activity
          </Link>
        </div>
      )}
    </Card>
  );
}
