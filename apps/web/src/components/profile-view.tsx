import { CharacterSelector } from "@/components/character-selector";
import { COMPETENCIES } from "@repo/contracts";
import type {
  CharacterOption,
  LearningStreak,
  Profile,
} from "@/lib/api-client";
import { AccomplishmentSummary } from "@/components/accomplishments";
import { ProfileSharing } from "@/components/profile-sharing";
import { LearningStreakGraph } from "@/components/learning-streak-graph";
import { AccountWindow } from "@/components/account-window";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Blob,
  Card,
  Progress,
  Star,
  Tag,
} from "@/components/neo";
import { formatXp, levelProgress } from "@/lib/format";

type ActivityEvent = Profile["activity"][number];

/** Read-only account details rendered in the account card. */
export type AccountDetails = {
  readonly name: string | null;
  readonly email: string | null;
};

function activityTitle(event: ActivityEvent): string {
  if (event.activityType === "quest") return "Quest submission";
  if (event.activityType === "ctf") return "CTF challenge";
  return "Reading completion";
}

function activityOutcome(event: ActivityEvent): string {
  if (event.activityType === "ctf") {
    const label = event.outcome.status === "solved" ? "Solved" : "Wrong flag";
    return `${label} · ${event.outcome.xpAwarded} XP`;
  }
  if (event.activityType === "quest") {
    if (event.outcome.status === "expired")
      return "Expired · no assessed answers";
    const label = event.outcome.passed ? "Passed" : "Not passed";
    return `${label} · ${event.outcome.score}% · ${event.outcome.xpAwarded} XP`;
  }
  return `Completed · ${event.outcome.xpAwarded} XP · not assessed`;
}

function CharacterSummary({
  profile,
  name,
}: Readonly<{ profile: Profile; name: string | null }>) {
  const character = profile.character;
  const { level, intoLevel, span } = levelProgress(profile.totalXp);

  return (
    <Card className="relative flex items-center gap-4 bg-(--neo-lavender) p-4 sm:p-6">
      <Star className="absolute -top-5 right-2 size-12" />
      <Avatar
        src={character?.imageUrl ?? undefined}
        name={character?.name ?? "?"}
      />
      <div className="min-w-0 flex-1 space-y-2">
        <strong className="block text-2xl">{name ?? "Adventurer"}</strong>
        <p>{character?.name ?? "No Character selected"}</p>
        <p className="text-sm font-bold">
          Adventurer Rank {profile.adventurerRank} • {formatXp(profile.totalXp)}
        </p>
        <div className="max-w-xs">
          <Progress
            value={intoLevel}
            max={span}
            label={`XP to Adventurer Rank ${level + 1}`}
          />
        </div>
      </div>
    </Card>
  );
}

function BadgeGrid({
  badges,
  descriptions,
}: Readonly<{
  badges: Profile["badges"];
  descriptions: Readonly<Record<string, string>>;
}>) {
  if (badges.length === 0) {
    return (
      <p className="text-sm text-(--neo-muted)">
        No Badges earned yet — complete Quests and Codelab challenges to start
        earning them.
      </p>
    );
  }

  return (
    <ul className="neo-stagger grid gap-3 sm:grid-cols-2">
      {badges.map((badge) => (
        <li
          key={badge.badgeDefinitionId}
          className="neo-card neo-flat space-y-2 p-4"
          title={descriptions[badge.slug]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Avatar name={badge.name} src={badge.imageUrl ?? undefined} />
            <strong className="min-w-16 flex-1">{badge.name}</strong>
            <Tag>Earned ×{badge.count}</Tag>
          </div>
          {descriptions[badge.slug] && (
            <p className="text-sm">{descriptions[badge.slug]}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ProfileView({
  profile,
  profileError,
  streak,
  characters,
  charactersError,
  badgeDescriptions,
  account,
  canApply = false,
  apiUrl,
}: Readonly<{
  profile: Profile | null;
  profileError: boolean;
  streak: LearningStreak | null;
  characters: readonly CharacterOption[];
  charactersError: boolean;
  badgeDescriptions: Readonly<Record<string, string>>;
  account: AccountDetails;
  canApply?: boolean;
  apiUrl: string;
}>) {
  return (
    <div className="neo-page space-y-6 wrap-anywhere">
      <div className="flex items-center gap-3">
        <h1 className="text-4xl sm:text-5xl">profile</h1>
        <Blob className="size-12" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {profile && !profileError ? (
          <CharacterSummary profile={profile} name={account.name} />
        ) : (
          <Alert>
            Your profile could not be loaded. Please try again later.
          </Alert>
        )}
        <div className="space-y-3">
          <Card className="space-y-3 p-4 sm:p-6">
            <h2 className="text-2xl">account</h2>
            <AccountWindow name={account.name} email={account.email} />
          </Card>
          {canApply && (
            <Link
              href="/contribute"
              className="inline-block font-bold underline underline-offset-4"
            >
              apply to contribute
            </Link>
          )}
        </div>
      </div>
      {profile && !profileError && (
        <>
          <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
            <h2 className="text-2xl">stats</h2>
            <AccomplishmentSummary summary={profile} />
          </Card>

          <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
            <h2 className="text-2xl">learning streak</h2>
            <LearningStreakGraph streak={streak} />
          </Card>

          <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
            <h2 className="text-2xl">badges</h2>
            <BadgeGrid
              badges={profile.badges}
              descriptions={badgeDescriptions}
            />
          </Card>

          <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
            <h2 className="text-2xl">change character</h2>
            {charactersError ? (
              <Alert>
                The character catalog could not be loaded. Please try again
                later.
              </Alert>
            ) : (
              <CharacterSelector
                characters={characters}
                initialCharacterId={profile.character?.id ?? null}
                apiUrl={apiUrl}
              />
            )}
          </Card>

          <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
            <h2 className="text-2xl">shared profile</h2>
            <ProfileSharing
              initialShareId={profile.sharing.shareId}
              apiUrl={apiUrl}
            />
          </Card>

          <section
            aria-label="Initial competency baseline"
            className="space-y-3"
          >
            <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
              <h2 className="text-2xl">initial competency baseline</h2>
              {profile.initialCompetencyBaseline ? (
                <>
                  <p className="text-sm text-(--neo-muted)">
                    Assessment-based snapshot; this is not a trained ML
                    estimate. Completed{" "}
                    {new Date(
                      profile.initialCompetencyBaseline.completedAt,
                    ).toLocaleDateString()}{" "}
                    (version{" "}
                    {profile.initialCompetencyBaseline.assessmentVersion.slice(
                      0,
                      12,
                    )}
                    ).
                  </p>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {profile.initialCompetencyBaseline.skills.map((skill) => (
                      <li key={skill.id} className="neo-card neo-flat p-3">
                        <span className="text-sm font-bold">
                          {COMPETENCIES.find(({ id }) => id === skill.id)
                            ?.title ?? skill.id}
                        </span>
                        <p className="text-sm text-(--neo-muted)">
                          {skill.score === null
                            ? "Unassessed"
                            : `${skill.score}% correct (${skill.correct}/${skill.assessed} questions)`}
                        </p>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-(--neo-muted)">
                  No initial assessment completed yet. Complete the designated
                  assessment from Quests to establish your baseline.
                </p>
              )}
            </Card>
          </section>

          <section aria-label="Recent learning activity" className="space-y-3">
            <Card flat className="neo-reveal space-y-4 p-4 sm:p-6">
              <h2 className="text-2xl">recent learning activity</h2>
              {profile.activity.length === 0 ? (
                <p className="text-sm text-(--neo-muted)">
                  No learning activity yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {profile.activity.map((event) => (
                    <li key={event.id} className="neo-card neo-flat p-3">
                      <span className="text-sm font-bold">
                        {activityTitle(event)}
                      </span>
                      <p className="text-sm text-(--neo-muted)">
                        {activityOutcome(event)}
                      </p>
                      <time
                        className="text-sm text-(--neo-muted)"
                        dateTime={event.occurredAt}
                      >
                        {new Date(event.occurredAt).toLocaleString()}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
