import type { SharedProfile } from "@/lib/api-client";
import { AccomplishmentSummary } from "@/components/accomplishments";
import { Alert, Avatar, Card, Tag } from "@/components/neo";
import { formatXp } from "@/lib/format";

/** `profile` null = the link is unknown or revoked; `error` = the lookup itself failed. */
export function SharedProfileView({
  profile,
  error,
  badgeDescriptions = {},
}: Readonly<{
  profile: SharedProfile | null;
  error: boolean;
  badgeDescriptions?: Readonly<Record<string, string>>;
}>) {
  if (error)
    return (
      <Alert>This profile could not be loaded. Please try again later.</Alert>
    );
  if (!profile)
    return (
      <Card>
        <output>
          This profile is not shared or the link has been revoked.
        </output>
      </Card>
    );
  return (
    <div className="space-y-8">
      <Card className="space-y-5 bg-(--neo-lavender)">
        <h1 className="text-3xl sm:text-5xl">shared profile</h1>
        <div className="flex items-center gap-4">
          <Avatar
            name={profile.character?.name ?? "?"}
            src={profile.character?.imageUrl ?? undefined}
          />
          <div className="min-w-0">
            <strong className="text-xl">
              {profile.character?.name ?? "A RediSetHack learner"}
            </strong>
            <p>
              adventurer rank {profile.adventurerRank} •{" "}
              {formatXp(profile.totalXp)}
            </p>
          </div>
        </div>
      </Card>
      <section className="space-y-4">
        <h2 className="text-2xl">accomplishments</h2>
        <AccomplishmentSummary summary={profile} />
      </section>
      <Card flat className="space-y-2 bg-(--neo-teal)">
        <h2 className="text-2xl">learning streak</h2>
        <p>
          current: {profile.currentStreak} • longest: {profile.longestStreak}{" "}
          days
        </p>
      </Card>
      <section className="space-y-4">
        <h2 className="text-2xl">badges</h2>
        {profile.badges.length === 0 ? (
          <p>No Badges earned yet.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {profile.badges.map((badge) => (
              <li key={badge.slug} className="neo-card neo-flat space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={badge.name} src={badge.imageUrl ?? undefined} />
                  <strong className="min-w-16 flex-1">{badge.name}</strong>
                  <Tag>earned ×{badge.count}</Tag>
                </div>
                {badgeDescriptions[badge.slug] && (
                  <p className="text-sm text-(--neo-muted)">
                    {badgeDescriptions[badge.slug]}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
