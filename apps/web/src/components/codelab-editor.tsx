"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import type { Language } from "@repo/contracts";
import {
  executeCode,
  getCodingActivity,
  submitCodingAttempt,
  type CodeExecutionResult,
  type CodingActivity,
  type CodingAttempt,
} from "@/lib/api-client";
import {
  CODELAB_LANGUAGES,
  codeAfterLanguageChange,
  executionStatusLabel,
  hasExecutionOutput,
  isLanguage,
  isSessionExpired,
  isUntouchedCode,
  languageLabel,
  starterFor,
  type SessionStarter,
} from "@/lib/codelab";
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  Progress,
  Select,
  Textarea,
  XPPill,
} from "@/components/neo";

/** The editor's line box — the gutter and the textarea share it so the
 *  numbers stay aligned with the code. */
const LINE_HEIGHT_PX = 24;
/** Textarea padding (8px top + 8px bottom). */
const EDITOR_PADDING_PX = 16;
const MIN_EDITOR_HEIGHT_PX = 256;
/** Past this the editor scrolls instead of growing further. */
const MAX_EDITOR_HEIGHT_PX = 640;

const CATEGORY_MESSAGE: Record<CodingAttempt["errorCategory"], string> = {
  none: "All checks passed.",
  wrong_answer: "Some checks produced the wrong output.",
  compile: "Your code did not compile.",
  runtime: "Your code crashed on a check.",
  timeout: "Your code took too long to run. Try a faster approach.",
};

/**
 * The code field: a monospace textarea with a line-number gutter. The gutter
 * is decorative (`aria-hidden`) — the textarea carries the value — and it
 * scrolls with the code so the numbers stay beside their lines.
 *
 * The gutter is given the same definite height as the textarea: left to size
 * itself it would inflate the row and stop scrolling, leaving the numbers
 * stuck at 1..n while the code scrolled on. `wrap="off"` keeps one logical
 * line on one visual row, which is what the gutter counts.
 */
export function CodeEditor({
  id,
  value,
  onChange,
  label,
}: Readonly<{
  id: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
}>) {
  const gutterRef = useRef<HTMLDivElement>(null);
  const lineCount = useMemo(
    () => Math.max(1, value.split("\n").length),
    [value],
  );
  const height = Math.min(
    MAX_EDITOR_HEIGHT_PX,
    Math.max(
      MIN_EDITOR_HEIGHT_PX,
      lineCount * LINE_HEIGHT_PX + EDITOR_PADDING_PX,
    ),
  );

  return (
    <div className="neo-control flex overflow-hidden p-0 focus-within:outline-3 focus-within:outline-(--neo-ink) focus-within:outline-offset-4">
      <div
        ref={gutterRef}
        aria-hidden="true"
        data-testid="code-gutter"
        style={{ height: `${height}px` }}
        className="w-12 shrink-0 overflow-hidden [border-right:var(--neo-border)] bg-(--neo-lavender) py-2 pr-2 text-right [font-family:ui-monospace,monospace] text-sm leading-6 select-none"
      >
        {Array.from({ length: lineCount }, (_, index) => (
          <div key={index} className="leading-6">
            {index + 1}
          </div>
        ))}
      </div>
      <textarea
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (gutterRef.current) {
            gutterRef.current.scrollTop = event.currentTarget.scrollTop;
          }
        }}
        spellCheck={false}
        wrap="off"
        style={{ height: `${height}px` }}
        className="min-h-64 w-full resize-none min-w-0 bg-(--neo-surface) px-3 py-2 [font-family:ui-monospace,monospace] text-sm leading-6 outline-none"
      />
    </div>
  );
}

/**
 * The output panel: its header says how the run went, its body carries
 * stdout and stderr. stderr carries the danger colour.
 */
export function OutputPanel({
  result,
  learnerElapsedTimeMs,
}: Readonly<{ result: CodeExecutionResult; learnerElapsedTimeMs: number }>) {
  const empty = !hasExecutionOutput(result);

  return (
    <Card className="space-y-2 text-sm">
      <h2 className="text-xl">output</h2>
      <p className="font-bold">{executionStatusLabel(result)}</p>
      <div className="text-sm font-bold text-(--neo-muted)">
        Request: {result.requestDurationMs}ms · Total: {learnerElapsedTimeMs}ms
      </div>
      {empty && (
        <p className="text-sm font-bold text-(--neo-muted)">
          Program produced no output.
        </p>
      )}
      {result.stdout.length > 0 && (
        <pre className="overflow-x-auto whitespace-pre-wrap [font-family:ui-monospace,monospace] text-sm">
          {result.stdout}
        </pre>
      )}
      {result.stderr.length > 0 && (
        <Alert>
          <strong>Standard error</strong>
          <pre className="overflow-x-auto whitespace-pre-wrap [font-family:ui-monospace,monospace] text-sm">
            {result.stderr}
          </pre>
        </Alert>
      )}
    </Card>
  );
}

/**
 * Execution controls and progress. Split out from the editor so
 * the busy state can be rendered — and asserted — on its own.
 */
export function RunControls({
  isRunning,
  canSubmit = false,
  onRun,
  onSubmit,
  onReset,
}: Readonly<{
  isRunning: boolean;
  canSubmit?: boolean;
  onRun: () => void;
  onSubmit?: () => void;
  onReset: () => void;
}>) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onRun} disabled={isRunning}>
          {isRunning ? "running…" : "run"}
        </Button>
        {canSubmit && (
          <Button onClick={onSubmit} disabled={isRunning}>
            submit for grading
          </Button>
        )}
        {/* Reset is blocked while a run is in flight: swapping the code under a
            running program would leave the output describing code that is no
            longer on screen. */}
        <Button variant="ghost" onClick={onReset} disabled={isRunning}>
          reset
        </Button>
      </div>
      {/* The live region stays mounted so the change to "running" is announced. */}
      <div aria-live="polite" className="space-y-1">
        {isRunning && (
          <>
            <Progress label="Running your code" />
            <p className="text-sm font-bold text-(--neo-muted)">
              Running your code…
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** The graded outcome of a coding activity. */
export function AttemptPanel({
  attempt,
}: Readonly<{ attempt: CodingAttempt }>) {
  return (
    <Card className="space-y-2 text-sm">
      <h2 className="text-xl">graded result</h2>
      <p className="block font-bold">
        {attempt.passed ? "Passed" : "Not yet"} — {attempt.checksPassed}/
        {attempt.checksTotal} checks ({attempt.score}%).{" "}
        {CATEGORY_MESSAGE[attempt.errorCategory]}
      </p>
      {attempt.xpAwarded > 0 && (
        <div className="flex items-center gap-2">
          <XPPill xp={attempt.xpAwarded} />
          <span className="font-bold">earned</span>
        </div>
      )}
      <ul className="wrap-anywhere [font-family:ui-monospace,monospace]">
        {attempt.visibleResults.map((r) => (
          <li key={r.input}>
            {r.passed ? "OK" : "FAIL"} input {JSON.stringify(r.input)}: expected{" "}
            {JSON.stringify(r.expected)}, got {JSON.stringify(r.actual.trim())}
          </li>
        ))}
      </ul>
      <p className="text-sm font-bold text-(--neo-muted)">
        Hidden checks are not shown. Sandbox time: {attempt.elapsedMs}ms.
      </p>
    </Card>
  );
}

/** The coding activity's prompt. */
export function ActivityPanel({
  activity,
}: Readonly<{ activity: CodingActivity }>) {
  const objectives = [
    ...activity.objectives.programming,
    ...activity.objectives.security,
  ];

  return (
    <Card className="space-y-2 wrap-anywhere">
      <p className="font-bold text-(--neo-muted)">coding activity</p>
      <h2 className="text-xl leading-relaxed">{activity.title}</h2>
      <p className="text-sm font-bold">{activity.prompt}</p>
      {objectives.length > 0 && (
        <ul className="list-disc pl-5 text-sm font-bold">
          {activity.objectives.programming.map((o) => (
            <li key={o}>Programming: {o}</li>
          ))}
          {activity.objectives.security.map((o) => (
            <li key={o}>Security: {o}</li>
          ))}
        </ul>
      )}
      {activity.provenance && (
        <p className="text-sm font-bold text-(--neo-muted)">
          Source: {activity.provenance.source}. Reviewed{" "}
          {activity.provenance.reviewedAt}.
        </p>
      )}
      <ul className="wrap-anywhere [font-family:ui-monospace,monospace] text-sm">
        {activity.visibleExamples.map((example) => (
          <li key={example.input}>
            Example: input {JSON.stringify(example.input)} → output{" "}
            {JSON.stringify(example.expected)}
          </li>
        ))}
      </ul>
    </Card>
  );
}

interface CodelabEditorProps {
  readonly apiUrl: string;
  readonly initialLanguage?: string;
  readonly initialCode?: string;
  /** When set, the editor opens that graded activity and offers "Submit for grading". */
  readonly activityId?: number;
}

export function CodelabEditor({
  apiUrl,
  initialLanguage,
  initialCode,
  activityId,
}: CodelabEditorProps) {
  const { getToken } = useAuth();
  const startingLanguage: Language = isLanguage(initialLanguage)
    ? initialLanguage
    : "python";
  const initialStarter: SessionStarter | null =
    initialCode !== undefined
      ? { language: startingLanguage, code: initialCode }
      : null;

  // The language the code on screen is written in. It only follows the
  // select while the code is untouched — edited code keeps the language it
  // was written in, so run never executes it under the wrong one.
  const [codeLanguage, setCodeLanguage] = useState<Language>(startingLanguage);
  const [code, setCode] = useState(() =>
    starterFor(startingLanguage, initialStarter),
  );
  const [sessionStarter, setSessionStarter] = useState<SessionStarter | null>(
    initialStarter,
  );
  const [languageNote, setLanguageNote] = useState<string | null>(null);
  const [stdin, setStdin] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<{
    title: string;
    message: string;
    detail?: string;
  } | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [learnerElapsedTimeMs, setLearnerElapsedTimeMs] = useState(0);
  const [activity, setActivity] = useState<CodingActivity | null>(null);
  const [attempt, setAttempt] = useState<CodingAttempt | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    if (activityId === undefined) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await getToken();
        if (!token)
          throw new Error("Unable to obtain authentication session token");
        const loaded = await getCodingActivity(apiUrl, token, activityId);
        if (cancelled) return;
        setActivity(loaded);
        setCodeLanguage(loaded.language);
        setCode(loaded.starterCode);
        setSessionStarter({
          language: loaded.language,
          code: loaded.starterCode,
        });
      } catch (err) {
        if (cancelled) return;
        if (isSessionExpired(err)) {
          setSessionExpired(true);
          return;
        }
        setError({
          title: "could not open activity",
          message:
            err instanceof Error
              ? err.message
              : "Could not open this activity.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activityId, apiUrl, getToken]);

  function handleLanguageChange(next: Language) {
    const untouched = isUntouchedCode(code, codeLanguage, sessionStarter);
    setCode(codeAfterLanguageChange(code, codeLanguage, next, sessionStarter));
    if (untouched) {
      // A fresh or untouched editor follows to the new language's starter.
      setCodeLanguage(next);
      setLanguageNote(null);
    } else {
      // The learner's code stays — and it stays in the language it was
      // written in, so run never executes it under the wrong one.
      const label = languageLabel(codeLanguage);
      setLanguageNote(
        `Your code is still ${label}, so the language stayed ${label}. Reset starts over with the ${label} starter.`,
      );
    }
    // The output and the grade described the previous code.
    setResult(null);
    setAttempt(null);
  }

  function handleReset() {
    setCode(starterFor(codeLanguage, sessionStarter));
    setLanguageNote(null);
    setResult(null);
    setAttempt(null);
  }

  async function handleSubmit() {
    if (activityId === undefined) return;
    setIsRunning(true);
    setError(null);
    setAttempt(null);
    try {
      const token = await getToken();
      if (!token) {
        setSessionExpired(true);
        return;
      }
      setAttempt(await submitCodingAttempt(apiUrl, token, activityId, code));
    } catch (err) {
      if (isSessionExpired(err)) {
        setSessionExpired(true);
        return;
      }
      setError({
        title: "grading failed",
        message:
          err instanceof Error
            ? err.message
            : "Grading failed. Your code is still here — try again.",
      });
    } finally {
      setIsRunning(false);
    }
  }

  async function handleRun() {
    const startedAt = performance.now();
    setIsRunning(true);
    setError(null);
    setResult(null);
    setLearnerElapsedTimeMs(0);
    try {
      const token = await getToken();
      if (!token) {
        setSessionExpired(true);
        return;
      }
      const execution = await executeCode(apiUrl, token, {
        language: codeLanguage,
        code,
        stdin,
      });
      setResult(execution);
      setLearnerElapsedTimeMs(Math.round(performance.now() - startedAt));
    } catch (err) {
      // The editor's inputs are left untouched — a failed run never discards
      // the learner's code.
      if (isSessionExpired(err)) {
        setSessionExpired(true);
        return;
      }
      setError({
        title: "execution failed",
        message: "Code execution failed. Your code is still here — try again.",
        detail: err instanceof Error ? err.message : "Unknown execution error.",
      });
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">codelab</h1>
        <div className="w-full sm:w-64">
          <Select
            label="Language"
            id="language-select"
            value={codeLanguage}
            // A graded activity fixes its own language — switching would
            // submit code in a language the checks were never written for.
            disabled={activity !== null}
            onChange={(event) => {
              const next = event.target.value;
              if (isLanguage(next)) handleLanguageChange(next);
            }}
          >
            {CODELAB_LANGUAGES.map((languageOption) => (
              <option key={languageOption.id} value={languageOption.id}>
                {languageOption.label}
              </option>
            ))}
          </Select>
        </div>
        {languageNote && (
          <p
            role="status"
            className="mt-2 text-sm font-bold text-(--neo-muted)"
          >
            {languageNote}
          </p>
        )}
      </header>
      {activity && <ActivityPanel activity={activity} />}
      <Card className="space-y-4 p-4 sm:p-6">
        <label className="block font-bold" htmlFor="code-input">
          Code
        </label>
        <CodeEditor
          id="code-input"
          label="Code"
          value={code}
          onChange={setCode}
        />
        <Textarea
          label="Standard input (optional — for programs that read input)"
          id="stdin-input"
          value={stdin}
          onChange={(event) => setStdin(event.target.value)}
          spellCheck={false}
          className="min-h-20 [font-family:ui-monospace,monospace] text-sm leading-6"
        />
        <RunControls
          isRunning={isRunning}
          canSubmit={activityId !== undefined}
          onRun={() => void handleRun()}
          onSubmit={() => void handleSubmit()}
          onReset={() => setResetOpen(true)}
        />
      </Card>
      {error && (
        <Alert className="space-y-2 wrap-anywhere">
          <h2>{error.title}</h2>
          <p>{error.message}</p>
          {error.detail && <p className="text-sm">{error.detail}</p>}
          {activityId === undefined && (
            <Button onClick={() => void handleRun()}>try again</Button>
          )}
        </Alert>
      )}
      {/* The live region stays mounted so the result is announced when it lands. */}
      <div aria-live="polite" className="space-y-6">
        {attempt && <AttemptPanel attempt={attempt} />}
        {result && (
          <OutputPanel
            result={result}
            learnerElapsedTimeMs={learnerElapsedTimeMs}
          />
        )}
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset"
        message="Restore starter code? Your edits will be lost."
        confirmLabel="Reset"
        cancelLabel="Cancel"
        onConfirm={handleReset}
      />

      <Dialog
        open={sessionExpired}
        onOpenChange={setSessionExpired}
        title="session expired"

        actions={
          <Link href="/sign-in" className="neo-button neo-press neo-primary">
            sign in
          </Link>
        }
      >
        Your session expired. Sign in again to keep running code — your code is
        still here.
      </Dialog>
    </div>
  );
}
