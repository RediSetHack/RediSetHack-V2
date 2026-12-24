"use client";

import type { ReviewQueueItem } from "@/lib/api-client";
import { kindInfo } from "@/lib/contributor-draft-form";
import { ReviewLesson } from "./review-lesson";

function Row({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div>
      <dt className="font-semibold text-sm text-(--neo-muted)">{label}</dt>
      <dd className="text-sm whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

function ReviewQuest({
  draft,
}: Readonly<{
  draft: Extract<ReviewQueueItem, { kind: "stage" }>["quests"][number] | Extract<ReviewQueueItem, { kind: "quest" }>;
}>) {
  return (
    <div className="space-y-3">
      <dl className="grid gap-2 sm:grid-cols-3">
        <Row label="Time limit">{draft.timeLimitSeconds}s</Row>
        <Row label="Passing score">{draft.passingScore}%</Row>
        <Row label="Description">{draft.description || "—"}</Row>
      </dl>
      <ol className="space-y-3">
        {draft.questions.map((question, index) => (
          <li
            key={question.id}
            className="rounded-(--neo-radius-md) border-2 border-(--neo-ink) bg-(--neo-surface) p-3"
          >
            <p className="text-sm font-bold">
              {index + 1}. {question.prompt}
            </p>
            <ul className="mt-2 space-y-1">
              {question.options.map((option) => (
                <li key={option.id} className="text-sm">
                  {option.id === question.correctOptionId ? "✔ " : "○ "}
                  {option.text}
                  {option.id === question.correctOptionId ? <span className="sr-only"> (correct)</span> : null}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A submitted draft as the reviewer should judge it, per kind. A CTF's flag is never shown. */
export function ReviewDraft({ draft }: Readonly<{ draft: ReviewQueueItem }>) {
  switch (draft.kind) {
    case "stage":
      return (
        <div className="space-y-4">
          <p>Proposed Stage reward: {draft.xpReward} XP</p>
          <ReviewLesson blocks={draft.lessonContent} />
          {draft.quests.map((quest, index) => (
            <section key={index} className="space-y-2">
              <h3 className="font-bold normal-case">
                quest {index + 1} · {quest.title} · {quest.xpReward} XP
              </h3>
              <ReviewQuest draft={quest} />
            </section>
          ))}
        </div>
      );
    case "zone":
      return (
        <dl className="space-y-2">
          <Row label="Description">{draft.description || "—"}</Row>
        </dl>
      );
    case "quest":
      return <ReviewQuest draft={draft} />;
    case "ctf":
      return (
        <dl className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Row label="Category">{draft.category}</Row>
            <Row label="Difficulty">{draft.difficulty}</Row>
          </div>
          <Row label="Brief">{draft.brief}</Row>
          <Row label={`Artifact · ${draft.artifactName}`}>
            <pre className="max-h-80 overflow-auto rounded-(--neo-radius-md) border-2 border-(--neo-ink) bg-(--neo-surface) p-2 font-mono text-xs">
              {draft.artifact}
            </pre>
          </Row>
          <p className="text-xs text-(--neo-muted)">
            The flag is stored hashed and is not shown. Solve the artifact to check it.
          </p>
        </dl>
      );
  }
}

export const kindLabel = (draft: ReviewQueueItem) => kindInfo(draft.kind).label;
