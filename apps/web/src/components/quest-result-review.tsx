import Link from "next/link";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QuestResultReview } from "@/lib/api-client";
import { Card, Star, Tag } from "@/components/neo";
/** The Result's submission time, or a dash when the API sent no usable date. */
export function formatSubmittedAt(submittedAt: string): string {
  const date = new Date(submittedAt);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US");
}

/**
 * The icon beside an option in the review: a check for the correct answer, an
 * x for the answer the learner chose, and nothing for the rest.
 */
function OptionMarker({
  isCorrect,
  wasChosen,
}: Readonly<{ isCorrect: boolean; wasChosen: boolean }>) {
  if (isCorrect) {
    return (
      <Check
        aria-hidden="true"
        data-testid="option-correct"
        className="size-4 shrink-0"
      />
    );
  }
  if (wasChosen) {
    return (
      <X
        aria-hidden="true"
        data-testid="option-incorrect"
        className="size-4 shrink-0"
      />
    );
  }
  return <span className="size-4 shrink-0" aria-hidden="true" />;
}

/**
 * The Result review: a summary of the submission plus every question
 * with the learner's answer and the correct answer marked with both an icon
 * and words, so the marking never relies on colour alone.
 */
export function QuestResultReviewPanel({
  review,
  questTitle,
  fallbackPassingScore,
}: Readonly<{
  review: QuestResultReview;
  questTitle: string;
  /** The Quest's current passing score, used when the Result predates it. */
  fallbackPassingScore?: number;
}>) {
  const passingScore =
    review.passingScore !== undefined
      ? review.passingScore
      : (fallbackPassingScore ?? null);
  const xpAwarded = review.xpAwarded ?? 0;

  return (
    <>
      <Card className="relative">
        <Star className="absolute -top-4 right-3 size-10" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl">{questTitle}</h1>
            <p className="mt-2 font-extrabold text-xl">
              Score: {review.score}%
            </p>
            <p className="mt-2 text-sm font-bold text-(--neo-muted)">
              Submitted {formatSubmittedAt(review.submittedAt)}
            </p>
          </div>
          <Tag
            className={review.passed ? "bg-(--neo-teal)" : "bg-(--neo-pink)"}
          >
            {review.passed ? "Passed" : "Not passed"}
          </Tag>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 border-t-2 border-(--neo-ink) pt-3 text-sm font-bold">
          <div>
            <dt className="text-(--neo-muted)">Passing score</dt>
            <dd>{passingScore === null ? "—" : `${passingScore}%`}</dd>
          </div>
          <div>
            <dt className="text-(--neo-muted)">XP awarded</dt>
            <dd>{xpAwarded} XP</dd>
          </div>
        </dl>
      </Card>

      {review.breakdown.length === 0 ? (
        <Card>No questions to review.</Card>
      ) : (
        <ol className="neo-stagger space-y-4">
          {review.breakdown.map((item, questionIndex) => (
            <li key={item.questionId}>
              <Card flat className="p-4 sm:p-6">
                <h2 className="mb-3 text-lg">question {questionIndex + 1}</h2>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <p className="text-base font-bold">{item.prompt}</p>
                  <Tag
                    className={
                      item.isCorrect ? "bg-(--neo-teal)" : "bg-(--neo-pink)"
                    }
                  >
                    {item.isCorrect ? "Correct" : "Incorrect"}
                  </Tag>
                </div>
                <ul className="mt-3 space-y-2">
                  {item.options.map((option) => {
                    const wasChosen = option.id === item.chosenOptionId;
                    const isCorrect = option.isCorrect;
                    return (
                      <li
                        key={option.id}
                        className={cn(
                          "flex flex-wrap items-center gap-2 rounded-(--neo-radius-md) border-2 border-(--neo-ink) p-3 font-semibold",
                          isCorrect && "bg-(--neo-teal)",
                          wasChosen && !isCorrect && "bg-(--neo-pink)",
                        )}
                      >
                        <OptionMarker
                          isCorrect={isCorrect}
                          wasChosen={wasChosen}
                        />
                        <span>{option.text}</span>
                        <span className="ml-auto flex flex-wrap gap-1 text-xs">
                          {isCorrect && <span>Correct answer</span>}
                          {wasChosen && <span>Your answer</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {item.chosenOptionId === null && (
                  <p className="mt-2 text-sm font-bold text-(--neo-muted)">
                    Not answered
                  </p>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/quests/${review.questId}/session`}
          className="neo-button neo-primary neo-press"
        >
          Retake quest
        </Link>
        <Link href="/quests" className="neo-button neo-ghost neo-press">
          Back to quests
        </Link>
      </div>
    </>
  );
}
