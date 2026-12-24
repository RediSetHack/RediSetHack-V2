import Link from "next/link";
import { Flag } from "lucide-react";
import type { CtfSummary } from "@/lib/api-client";
import {
  ChallengeStatus,
  CtfChallengeFacts,
} from "@/components/ctf-challenge-facts";
import { Alert, Card, Tag } from "@/components/neo";
import { RetryButton } from "@/components/retry-button";
function ChallengeCard({ challenge }: { challenge: CtfSummary }) {
  return (
    <li>
      <Card className="space-y-4 wrap-anywhere">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">{challenge.title}</h2>
          <ChallengeStatus solved={challenge.solved} />
        </header>
        <CtfChallengeFacts challenge={challenge} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          {challenge.skills.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {challenge.skills.map((skill) => (
                <li key={skill}>
                  <Tag>{skill}</Tag>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={`/ctf?challenge=${challenge.id}`}
            className="neo-button neo-press neo-primary"
          >
            <Flag aria-hidden="true" className="size-4" />
            open challenge
          </Link>
        </div>
      </Card>
    </li>
  );
}
export function CtfChallengeList({
  challenges,
  error,
}: Readonly<{ challenges: CtfSummary[] | null; error: boolean }>) {
  if (error)
    return (
      <Alert>
        Challenges could not be loaded. <RetryButton />
      </Alert>
    );
  if (!challenges?.length)
    return (
      <Card>
        No challenges available yet. Finish more Stages to unlock them.
      </Card>
    );
  return (
    <ul className="neo-stagger space-y-5">
      {challenges.map((challenge) => (
        <ChallengeCard key={challenge.id} challenge={challenge} />
      ))}
    </ul>
  );
}
