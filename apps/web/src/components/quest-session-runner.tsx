"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { cn } from "@/lib/utils";
import { formatXp } from "@/lib/format";
import {
  submitQuest,
  type QuestSession,
  type QuestSubmitResult,
} from "@/lib/api-client";
import {
  accumulateAnswer,
  clockSkewMs,
  countdownAnnouncement,
  formatCountdown,
  isCountdownDanger,
  isExpired,
  questResultSummary,
  secondsRemaining,
  shouldAutoSubmit,
  submitErrorDetail,
  SUBMIT_ERROR_MESSAGE,
  toSubmission,
  unansweredSubmitMessage,
  type AnswerMap,
} from "@/lib/quest-session";
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  RadioCard,
  Star,
  Tag,
} from "@/components/neo";
const OPTION_LABELS = ["A", "B", "C", "D", "E", "F"];

function CountdownAnnouncement({
  announcement,
}: Readonly<{ announcement: string | null }>) {
  // Visually hidden and updated only at coarse checkpoints (see the tick
  // handler below) so the countdown doesn't spam a screen reader every
  // second — "announced non-intrusively" per the acceptance criteria.
  return (
    <div aria-live="polite" className="sr-only">
      {announcement}
    </div>
  );
}

export function SubmissionError({
  detail,
  onRetry,
}: Readonly<{ detail?: string | null; onRetry: () => void }>) {
  const message = submitErrorDetail(detail);
  return (
    <Alert>
      <p>{SUBMIT_ERROR_MESSAGE}</p>
      {message && <p>{message}</p>}
      <Button className="mt-3" onClick={onRetry}>
        Retry
      </Button>
    </Alert>
  );
}

export function SubmissionResult({
  result,
  questId,
  title,
}: Readonly<{ result: QuestSubmitResult; questId: number; title: string }>) {
  const summary = questResultSummary(result);
  return (
    <div className="space-y-4" aria-live="polite">
      <Card className="relative pr-16">
        <Star className="absolute top-2 right-2 size-12" />
        <p className="mb-2 font-semibold">{title}</p>
        <h1 className="text-3xl">{summary.headline}</h1>
        <p className="mt-3 font-extrabold text-xl">{summary.score}</p>
        {summary.note && (
          <p className="mt-2 text-xs font-bold text-(--neo-muted)">
            {summary.note}
          </p>
        )}
      </Card>

      <Card flat>
        <p className="text-xl font-extrabold">
          {result.xpAwarded > 0
            ? `+${formatXp(result.xpAwarded)} awarded`
            : "No XP awarded"}
        </p>
        <p className="mt-2 text-xs font-bold text-(--neo-muted)">
          XP is only awarded the first time you pass a Quest — retaking a Quest
          you&apos;ve already passed is free to do, but won&apos;t earn XP
          again.
        </p>
      </Card>

      <Card flat>
        <h2 className="mb-3 text-xl">badges earned</h2>
        {result.badgesEarned.length > 0 ? (
          <ul className="space-y-2">
            {result.badgesEarned.map((badge) => (
              <li key={badge.id}>
                <Tag>
                  {badge.name}
                  {badge.awardCount > 1 ? ` ×${badge.awardCount}` : ""}
                </Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm font-bold text-(--neo-muted)">
            No badges earned.
          </p>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/quests/results/${result.resultId}`}
          className="neo-button neo-primary neo-press"
        >
          Review your answers
        </Link>
        <Link
          href={`/quests/${questId}/session`}
          className="neo-button neo-ghost neo-press"
        >
          Retake quest
        </Link>
        <Link href="/quests" className="neo-button neo-ghost neo-press">
          Back to quests
        </Link>
      </div>
    </div>
  );
}

export function QuestSessionRunner({
  questId,
  session,
  apiUrl,
}: Readonly<{ questId: number; session: QuestSession; apiUrl: string }>) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [index, setIndex] = useState(0);
  // ponytail: skew includes the start-to-hydrate latency; the server's
  // persisted deadline is what actually decides credit.
  const [skewMs] = useState(() => clockSkewMs(session.serverTime, Date.now()));
  const [remaining, setRemaining] = useState(() =>
    secondsRemaining(session.expiresAt, Date.now(), skewMs),
  );
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<QuestSubmitResult | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [timesUpOpen, setTimesUpOpen] = useState(false);

  // A ref, not state, so the interval's auto-submit always sees the latest
  // answers without needing to be torn down and rebuilt on every keystroke.
  const answersRef = useRef<AnswerMap>({});
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const submittedRef = useRef(false);
  // Expiry should trigger exactly one automatic submit attempt, not one
  // every tick while a failed attempt's error is on screen — the visible
  // "Submit Quest" button is the retry path after that.
  const autoSubmitTriggeredRef = useRef(false);

  const doSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to obtain authentication session token");
      }
      const submitResult = await submitQuest(
        apiUrl,
        token,
        questId,
        session.id,
        toSubmission(answersRef.current),
      );
      // Re-run the app shell's Server Component so a passing result's new
      // XP/Level show up without a fresh sign-in.
      router.refresh();
      setResult(submitResult);
    } catch (err) {
      // Allow a retry without losing anything already answered.
      submittedRef.current = false;
      // The "submitting…" dialog must not sit on top of the retry path once
      // the automatic submission has failed.
      setTimesUpOpen(false);
      setSubmitError(err instanceof Error ? err.message : SUBMIT_ERROR_MESSAGE);
    } finally {
      setIsSubmitting(false);
    }
  }, [apiUrl, getToken, questId, router, session.id]);

  useEffect(() => {
    if (result) return;

    const tick = () => {
      const secs = secondsRemaining(session.expiresAt, Date.now(), skewMs);
      setRemaining(secs);
      const announcementText = countdownAnnouncement(secs);
      if (announcementText) {
        setAnnouncement(announcementText);
      }
      if (
        shouldAutoSubmit(
          isExpired(session.expiresAt, Date.now(), skewMs),
          autoSubmitTriggeredRef.current,
        )
      ) {
        autoSubmitTriggeredRef.current = true;
        setTimesUpOpen(true);
        void doSubmit();
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session.expiresAt, skewMs, doSubmit, result]);

  const answeredSet = useMemo(() => {
    const set = new Set<number>();
    session.questions.forEach((q, i) => {
      if (answers[q.id] !== undefined) set.add(i);
    });
    return set;
  }, [answers, session.questions]);

  if (result) {
    return (
      <SubmissionResult
        result={result}
        questId={questId}
        title={session.title}
      />
    );
  }

  const question = session.questions[index];
  const total = session.questions.length;
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = total - answeredCount;
  const danger = isCountdownDanger(remaining);

  return (
    <div className="space-y-4">
      <CountdownAnnouncement announcement={announcement} />

      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl">{session.title}</h1>
            <p>
              Question {index + 1} of {total} · {answeredCount} answered
            </p>
          </div>
          <div
            role="timer"
            className={cn(
              "min-h-24 min-w-42 rounded-(--neo-radius-md) border-2 border-(--neo-ink) px-3 py-2 font-bold",
              danger ? "bg-(--neo-pink)" : "bg-(--neo-yellow)",
            )}
          >
            <span className="block text-sm">Time remaining:</span>
            <strong className="text-3xl tabular-nums">
              {formatCountdown(remaining)}
            </strong>
            {danger && (
              <span className="block text-sm">Time is running out</span>
            )}
          </div>
        </div>
        <p className="mt-4 mb-2 text-sm">
          Pick a number to jump to a question.
        </p>
        <ol aria-label="Question tracker" className="flex flex-wrap gap-3">
          {session.questions.map((q, i) => {
            const state =
              i === index
                ? "current"
                : answeredSet.has(i)
                  ? "answered"
                  : "unanswered";
            return (
              <li key={q.id}>
                <Button
                  variant={i === index ? "primary" : "ghost"}
                  className={cn(
                    "min-w-11 px-2",
                    state === "answered" && "bg-(--neo-teal)",
                  )}
                  aria-label={`Question ${i + 1}: ${state}`}
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => setIndex(i)}
                >
                  {i + 1}
                  {answeredSet.has(i) && " ✓"}
                </Button>
              </li>
            );
          })}
        </ol>
      </Card>
      {question && (
        <Card flat className="p-4 sm:p-6">
          <fieldset className="min-w-0">
            <legend className="text-xl font-bold">{question.prompt}</legend>
            {(Boolean(question.difficulty) ||
              (question.competencies?.length ?? 0) > 0) && (
              <div className="mt-2 text-xs font-bold text-(--neo-muted)">
                {question.difficulty && (
                  <p>Difficulty: {question.difficulty}</p>
                )}
                {question.competencies?.map((competency) => (
                  <p key={competency.id}>{competency.objective}</p>
                ))}
              </div>
            )}
            <div className="mt-4 space-y-4">
              {question.options.map((option, optionIndex) => {
                const selected = answers[question.id] === option.id;
                return (
                  <RadioCard
                    key={option.id}
                    className="w-full justify-start text-left [&_input]:shrink-0"
                    label={
                      <span>
                        {OPTION_LABELS[optionIndex] ?? optionIndex + 1}.{" "}
                        {option.text}
                        {selected && <strong> ✓ Selected</strong>}
                      </span>
                    }
                    name={`question-${question.id}`}
                    value={option.id}
                    checked={selected}
                    onChange={() =>
                      setAnswers((prev) =>
                        accumulateAnswer(prev, question.id, option.id),
                      )
                    }
                  />
                );
              })}
            </div>
          </fieldset>
        </Card>
      )}

      {submitError && (
        <SubmissionError detail={submitError} onRetry={doSubmit} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
          >
            Previous
          </Button>
          <Button
            variant="ghost"
            onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
            disabled={index === total - 1}
          >
            Next
          </Button>
        </div>
        <Button
          onClick={() =>
            unansweredCount > 0 ? setConfirmSubmitOpen(true) : void doSubmit()
          }
          disabled={isSubmitting}
        >
          {isSubmitting ? "Submitting…" : "Submit quest"}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        title="submit quest?"
        message={unansweredSubmitMessage(unansweredCount)}
        confirmLabel="Submit"
        cancelLabel="Cancel"
        onConfirm={() => void doSubmit()}
      />

      <Dialog
        open={timesUpOpen}
        onOpenChange={setTimesUpOpen}
        title="time's up"
      >
        Submitting your answers…
      </Dialog>
    </div>
  );
}
