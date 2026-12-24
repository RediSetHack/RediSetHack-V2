import { auth, currentUser } from "@clerk/nextjs/server";
import Link from "next/link";
import { Map, ScrollText, Code2, Award, Star } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { UnregisteredUserCard } from "@/components/unregistered-user-card";
import { Avatar, Card, IconBox, Tag, XPPill } from "@/components/neo";
import { Decorations, PublicPage } from "@/components/public-page";
import {
  getCurrentUser,
  getLeaderboard,
  getProfile,
  getTodayEvent,
  getRegions,
  getStages,
  getZones,
  type Leaderboard,
  type Profile,
  type DailyEvent,
} from "@/lib/api-client";
import { findNovelResume } from "@/lib/novel-resume";

const features = [
  [Map, "map", "Progress through Regions and Zones", "bg-(--neo-teal)"],
  [ScrollText, "quests", "Timed quizzes with XP rewards", "bg-(--neo-pink)"],
  [Code2, "codelab", "Run code in five languages", "bg-(--neo-lavender)"],
  [Award, "badges", "Collect Badges and earn XP", "bg-(--neo-yellow)"],
] as const;

const DEFAULT_TOP_LEARNERS = [
  { rank: 1, name: "Ada Lovelace", totalXp: 1337 },
  { rank: 2, name: "Grace Hopper", totalXp: 1024 },
  { rank: 3, name: "Alan Turing", totalXp: 800 },
];

export type ResumeInfo = {
  href: string;
  stageTitle: string;
  regionName?: string;
  zoneName?: string;
  xpReward?: number;
};

/** The signed-in learner's "Continue" target: the first novel Stage, or the Map. */
export async function resolveResume(
  apiUrl: string,
  token: string,
): Promise<ResumeInfo> {
  try {
    const regions = await getRegions(apiUrl).catch(() => []);
    const region = regions[0];
    if (!region) return { href: "/map", stageTitle: "Map" };
    const zones = await getZones(apiUrl, region.id).catch(() => []);
    const zone = zones[0];
    if (!zone) return { href: "/map", stageTitle: "Map" };
    const stages = await getStages(apiUrl, token, zone.id).catch(() => []);
    const resume = findNovelResume([{ zone, stages }]);
    if (!resume) return { href: "/map", stageTitle: "Map" };
    return {
      href: `/map/${region.id}/${resume.zone.id}/${resume.stage.id}`,
      stageTitle: resume.stage.title,
      regionName: region.name,
      zoneName: zone.name,
      xpReward: resume.stage.xpReward,
    };
  } catch (error) {
    console.error("Failed to resolve resume:", error);
    return { href: "/map", stageTitle: "Map" };
  }
}

export default async function Home() {
  const { userId, getToken } = await auth();
  const user = userId ? await currentUser() : null;
  const role = (user?.publicMetadata?.role as string | undefined) ?? "user";
  const isAdmin = role === "admin";
  const userEmail =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses?.[0]?.emailAddress ??
    "";

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

  if (!userId) return await VisitorHome({ apiUrl, getToken });

  const token = await getToken();
  let dbUser = null;
  let isNewUserWithoutAccount = false;
  let profile: Profile | null = null;
  let profileError = false;
  let event: DailyEvent | null = null;
  let eventError = false;

  if (token) {
    try {
      const [me, p, ev] = await Promise.allSettled([
        getCurrentUser(apiUrl, token),
        getProfile(apiUrl, token),
        getTodayEvent(apiUrl),
      ]);
      dbUser = me.status === "fulfilled" ? me.value : null;
      isNewUserWithoutAccount = !dbUser;
      profile = p.status === "fulfilled" ? p.value : null;
      profileError = p.status === "rejected";
      event = ev.status === "fulfilled" ? ev.value : null;
      eventError = ev.status === "rejected";
    } catch (error) {
      console.error("Failed to load user profile:", error);
    }
  }

  if (isNewUserWithoutAccount) {
    return (
      <PublicPage header={false}>
        <UnregisteredUserCard email={userEmail} apiUrl={apiUrl} />
      </PublicPage>
    );
  }

  const resumeTarget = token
    ? await resolveResume(apiUrl, token)
    : { href: "/map", stageTitle: "Map" };

  const rank = profile?.adventurerRank ?? profile?.level ?? 1;
  const totalXp = profile?.totalXp ?? dbUser?.totalXp ?? 0;
  const badgeCount = profile?.badges?.reduce((sum, b) => sum + b.count, 0) ?? 0;

  return (
    <AppShell
      profile={profile}
      profileError={profileError}
      event={event}
      eventError={eventError}
      role={role}
    >
      <div className="neo-page public-page relative isolate pt-6 pb-16 xl:pb-6 wrap-anywhere">
        <Decorations />
        <div className="relative mx-auto max-w-4xl space-y-8">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-5xl">
                welcome back, {user?.firstName ?? user?.username ?? "learner"}
              </h1>
              <p className="mt-2 text-(--neo-muted)">{userEmail}</p>
            </div>
            {isAdmin && (
              <Link
                href="/admin"
                className="neo-button neo-ghost neo-press bg-(--neo-surface)"
              >
                admin control panel
              </Link>
            )}
          </header>
          <Card className="space-y-5 bg-(--neo-lavender)">
            <h2 className="text-2xl">continue where you left off</h2>
            <Card
              flat
              className="flex flex-wrap items-center justify-between gap-4 p-4"
            >
              <div className="space-y-2">
                <p className="text-sm">
                  {resumeTarget.regionName && resumeTarget.zoneName ? (
                    <>
                      {resumeTarget.regionName} › {resumeTarget.zoneName}
                    </>
                  ) : (
                    "next unlocked stage"
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <strong className="text-xl">{resumeTarget.stageTitle}</strong>
                  {resumeTarget.xpReward !== undefined && (
                    <XPPill xp={resumeTarget.xpReward} />
                  )}
                </div>
              </div>
              <Link
                href={resumeTarget.href}
                className="neo-button neo-primary neo-press"
              >
                continue
              </Link>
            </Card>
          </Card>
          <dl className="grid gap-4 sm:grid-cols-3">
            {[
              ["adventurer rank", "level " + rank],
              ["total xp", totalXp + " XP"],
              ["badges", badgeCount],
            ].map(([label, value]) => (
              <Card
                flat
                key={label}
                className="flex flex-wrap items-center justify-between gap-2 p-4 sm:block"
              >
                <dt>{label}</dt>
                <dd className="text-2xl font-extrabold">{value}</dd>
              </Card>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-4">
            <Tag className="mr-auto">
              <Star aria-hidden className="size-4" />
              today ·{" "}
              {event?.eventType === "bonus"
                ? `bonus day ×${event.xpMultiplier} XP`
                : "normal day"}
            </Tag>
            <Link
              href="/quests"
              className="neo-button neo-ghost neo-press bg-(--neo-surface)"
            >
              quests
            </Link>
            <Link
              href="/codelab"
              className="neo-button neo-ghost neo-press bg-(--neo-surface)"
            >
              codelab
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

async function VisitorHome({
  apiUrl,
  getToken,
}: Readonly<{ apiUrl: string; getToken: () => Promise<string | null> }>) {
  let leaderboard: Leaderboard | null = null;
  try {
    const token = await getToken().catch(() => null);
    if (token) {
      leaderboard = await getLeaderboard(apiUrl, token, 1, 3);
    }
  } catch (error) {
    console.error("Failed to load leaderboard teaser:", error);
  }

  const entries =
    leaderboard && leaderboard.entries.length > 0
      ? leaderboard.entries.slice(0, 3).map((e) => ({
          rank: e.rank,
          name: e.name ?? "Learner",
          totalXp: e.totalXp,
        }))
      : DEFAULT_TOP_LEARNERS;

  return (
    <PublicPage>
      <section className="grid w-full items-center gap-12 py-8 lg:grid-cols-[3fr_2fr] lg:py-16">
        <div className="space-y-6">
          <h1 className="max-w-[12ch] text-[clamp(2.75rem,7vw,5rem)]">
            learn to code. level up.
          </h1>
          <p className="max-w-md text-lg leading-relaxed text-(--neo-muted)">
            Write your first program, test your skills in timed quests and earn
            XP as you explore the map.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link
              href="/sign-up"
              className="neo-button neo-pill neo-press px-8"
            >
              sign up
            </Link>
            <Link
              href="/sign-in"
              className="neo-button neo-ghost neo-press bg-(--neo-surface)"
            >
              sign in
            </Link>
          </div>
        </div>
        <Card className="min-w-0 space-y-5 bg-(--neo-lavender) p-4 sm:p-6">
          <h2 className="text-3xl">top learners</h2>
          <ol className="space-y-3">
            {entries.map((entry) => (
              <li
                key={entry.rank}
                className="neo-card neo-flat flex flex-wrap items-center gap-3 p-3 font-bold"
              >
                <span>#{entry.rank}</span>
                <Avatar name={entry.name} />
                <span className="min-w-12 flex-1">{entry.name}</span>
                <XPPill xp={entry.totalXp} />
              </li>
            ))}
          </ol>
        </Card>
      </section>
      <section className="neo-stagger mt-8 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(([Icon, title, copy, color]) => (
          <Card flat key={title} className="space-y-3">
            <IconBox className={color}>
              <Icon aria-hidden className="size-5" />
            </IconBox>
            <h2 className="text-2xl">{title}</h2>
            <p className="text-(--neo-muted)">{copy}</p>
          </Card>
        ))}
      </section>
      <div className="my-10 flex flex-wrap justify-center gap-3">
        {["Python", "JavaScript", "C++", "C", "Java"].map((language) => (
          <Tag key={language}>{language}</Tag>
        ))}
      </div>
      <footer>© RediSetHack</footer>
    </PublicPage>
  );
}
