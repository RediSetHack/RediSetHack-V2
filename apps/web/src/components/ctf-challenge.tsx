"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { Check, Download, X } from "lucide-react";
import {
  ApiError,
  getCtfArtifact,
  getCtfChallenge,
  submitCtfFlag,
  type CtfArtifact,
  type CtfChallenge,
} from "@/lib/api-client";
import { artifactFileName, flagVerdict } from "@/lib/ctf";
import {
  ChallengeStatus,
  CtfChallengeFacts,
} from "@/components/ctf-challenge-facts";
import { Alert, Button, Card, Input } from "@/components/neo";
/** Saves the artifact to the learner's machine. */
function downloadArtifact(name: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = artifactFileName(name);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function CtfChallengeView({
  apiUrl,
  challengeId,
}: Readonly<{ apiUrl: string; challengeId: number }>) {
  const { getToken } = useAuth();
  const [challenge, setChallenge] = useState<CtfChallenge | null>(null);
  const [artifact, setArtifact] = useState<CtfArtifact | null>(null);
  const [flag, setFlag] = useState("");
  const [verdict, setVerdict] = useState<ReturnType<typeof flagVerdict> | null>(
    null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const token = (await getToken()) ?? "";
        const [c, a] = await Promise.all([
          getCtfChallenge(apiUrl, token, challengeId),
          getCtfArtifact(apiUrl, token, challengeId),
        ]);
        setChallenge(c);
        setArtifact(a);
      } catch (e) {
        setLoadError(
          e instanceof ApiError && e.status === 403
            ? "This challenge is locked until you finish the earlier Stage."
            : "Could not load this challenge.",
        );
      }
    })();
  }, [apiUrl, challengeId, getToken]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setVerdict(null);
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await submitCtfFlag(
        apiUrl,
        (await getToken()) ?? "",
        challengeId,
        flag,
      );
      setVerdict(flagVerdict(result));
      if (result.correct) setChallenge((c) => (c ? { ...c, solved: true } : c));
    } catch (e) {
      setSubmitError(
        e instanceof ApiError && e.status === 429
          ? e.message
          : "Could not submit the flag.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) return <Alert>{loadError}</Alert>;
  if (!challenge || !artifact)
    return <Card role="status">Loading challenge…</Card>;
  return (
    <div className="space-y-5">
      <Card className="space-y-4 wrap-anywhere">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl">{challenge.title}</h1>
          <ChallengeStatus solved={challenge.solved} />
        </header>
        <CtfChallengeFacts challenge={challenge} />
        <p>{challenge.brief}</p>
      </Card>
      <Card className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl">artifact</h2>
          <Button
            variant="ghost"
            onClick={() => downloadArtifact(artifact.name, artifact.content)}
          >
            <Download aria-hidden="true" className="size-4" />
            download
          </Button>
        </header>
        <p className="wrap-anywhere [font-family:ui-monospace,monospace] text-sm font-bold">
          {artifact.name}
        </p>
        <pre className="overflow-x-auto whitespace-pre-wrap [font-family:ui-monospace,monospace] text-sm">
          {artifact.content}
        </pre>
      </Card>
      <Card className="space-y-4">
        <h2 className="text-xl">flag submission</h2>
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <Input
              label="Flag"
              value={flag}
              onChange={(e) => setFlag(e.target.value)}
              maxLength={200}
              placeholder="RSH{...}"
              className="[font-family:ui-monospace,monospace]"
            />
          </div>
          <Button type="submit" disabled={!flag.trim() || submitting}>
            {submitting ? "submitting…" : "submit"}
          </Button>
        </form>
        {verdict && (
          <output className="flex items-start gap-2 font-bold">
            {verdict.tone === "success" ? (
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            ) : (
              <X aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            )}
            {verdict.message}
          </output>
        )}
        {submitError && <Alert>{submitError}</Alert>}
      </Card>
    </div>
  );
}
