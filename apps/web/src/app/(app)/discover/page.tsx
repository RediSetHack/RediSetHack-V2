import { auth } from "@clerk/nextjs/server";
import Link from "next/link";

import { getDiscover } from "@/lib/api-client";
import { COMPETENCIES, type DiscoveryItem } from "@repo/contracts";
import {
  Alert,
  Card,
  Input,
  Select,
  Tag,
  XPPill,
  Button,
} from "@/components/neo";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const DEFAULT_LIMIT = 25;

type SearchParams = Readonly<{
  q?: string | string[];
  competency?: string | string[];
  difficulty?: string | string[];
}>;

type FilterParams = Readonly<{
  q: string;
  competency: string;
  difficulty: string;
}>;

function parseFilters(searchParams: SearchParams): FilterParams {
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const competency =
    typeof searchParams.competency === "string" ? searchParams.competency : "";
  const difficulty =
    typeof searchParams.difficulty === "string" ? searchParams.difficulty : "";
  return { q, competency, difficulty };
}

function statusLabel(status: DiscoveryItem["status"]): string {
  return {
    locked: "Locked",
    available: "Unlocked",
    completed: "Completed",
  }[status ?? "locked"];
}

function RegionCard({ item }: Readonly<{ item: DiscoveryItem }>) {
  return (
    <li>
      <Link
        href={`/map/${item.id}`}
        className="block neo-card neo-press h-full p-4"
      >
        <p className="text-lg font-bold">{item.title}</p>
        {item.description && (
          <p className="mt-1 text-sm text-(--neo-muted)">{item.description}</p>
        )}
        {item.storyIntro && (
          <p className="mt-2 text-sm font-bold">Novel · {item.storyIntro}</p>
        )}
      </Link>
    </li>
  );
}

function ZoneCard({ item }: Readonly<{ item: DiscoveryItem }>) {
  const href =
    item.regionId != null ? `/map/${item.regionId}/${item.id}` : undefined;
  const content = (
    <>
      <p className="text-lg font-bold">{item.title}</p>
      {item.description && (
        <p className="mt-1 text-sm text-(--neo-muted)">{item.description}</p>
      )}
      {item.regionName && (
        <p className="mt-1 text-sm text-(--neo-muted)">In {item.regionName}</p>
      )}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="block neo-card neo-press h-full p-4">
          {content}
        </Link>
      ) : (
        <Card flat>{content}</Card>
      )}
    </li>
  );
}

function StageCard({ item }: Readonly<{ item: DiscoveryItem }>) {
  const competencies = item.competencies ?? [];
  const locked = item.status === "locked";
  const href =
    !locked && item.regionId != null && item.zoneId != null
      ? `/map/${item.regionId}/${item.zoneId}/${item.id}`
      : undefined;

  const body = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-bold">{item.title}</p>
        <Tag>{statusLabel(item.status)}</Tag>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <XPPill xp={item.xpReward ?? 0} />
        {item.difficulty && (
          <span className="text-sm text-(--neo-muted)">{item.difficulty}</span>
        )}
      </div>
      {competencies.length > 0 && (
        <p
          className="mt-1 text-sm text-(--neo-muted) truncate"
          title={competencies.map((c) => c.title).join(", ")}
        >
          {competencies.map((c) => c.title).join(", ")}
        </p>
      )}
      {locked && item.lockReason && (
        <p className="mt-2 text-sm text-(--neo-muted)">{item.lockReason}</p>
      )}
    </>
  );

  if (locked) {
    return (
      <li
        key={item.id}
        className="neo-card neo-flat p-3"
        aria-label={`${item.title}, locked, worth ${item.xpReward ?? 0} XP`}
      >
        {body}
      </li>
    );
  }

  return (
    <li>
      {href ? (
        <Link
          href={href}
          className="block neo-card neo-press h-full p-4"
          aria-label={`${item.title}, ${statusLabel(item.status)}, worth ${item.xpReward ?? 0} XP`}
        >
          {body}
        </Link>
      ) : (
        <Card flat>{body}</Card>
      )}
    </li>
  );
}

export default async function DiscoverPage({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const filters = parseFilters(await searchParams);

  const { getToken } = await auth();
  const token = await getToken();

  let items: DiscoveryItem[] = [];
  let error = false;
  try {
    items = await getDiscover(API_URL, token ?? "", {
      q: filters.q || undefined,
      competency: filters.competency || undefined,
      difficulty: filters.difficulty || undefined,
      limit: DEFAULT_LIMIT,
    });
  } catch {
    error = true;
  }

  const stages = items.filter((i) => i.kind === "stage");
  const regions = items.filter((i) => i.kind === "region");
  const zones = items.filter((i) => i.kind === "zone");
  const novels = regions.filter((item) => item.storyIntro !== null);
  const hasActiveFilters =
    filters.q !== "" || filters.competency !== "" || filters.difficulty !== "";

  const relevantCompetencies = COMPETENCIES;

  return (
    <div className="neo-page wrap-anywhere mx-auto w-full max-w-5xl p-4 sm:p-10 space-y-6">
      <header>
        <h1 className="text-4xl sm:text-5xl">discover</h1>
        <p className="text-sm text-(--neo-muted)">
          Browse approved learning content by interest and difficulty.
        </p>
      </header>

      <Card className="bg-(--neo-lavender) p-4 sm:p-6">
        <form className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <Input
              label="search"
              id="discover-search"
              name="q"
              defaultValue={filters.q}

              placeholder="Search titles…"
            />
          </div>
          <div className="min-w-0 flex-1">
            <Select
              label="interest / competency"
              id="discover-competency"
              name="competency"
              defaultValue={filters.competency}
            >
              <option value="">Any</option>
              {relevantCompetencies.map((competency) => (
                <option key={competency.id} value={competency.id}>
                  {competency.title}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-0 flex-1">
            <Select
              label="difficulty"
              id="discover-difficulty"
              name="difficulty"
              defaultValue={filters.difficulty}
            >
              <option value="">Any</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </Select>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit">update</Button>
            {hasActiveFilters && (
              <Link href="?" className="neo-button neo-press neo-ghost">
                clear
              </Link>
            )}
          </div>
        </form>
      </Card>

      {error && (
        <Alert>The catalog could not be loaded. Please try again.</Alert>
      )}

      {!error && items.length === 0 && (
        <Card flat>
          <p className="text-sm text-(--neo-muted)">
            {hasActiveFilters
              ? "No content matches your current filters."
              : "No approved content available yet — check back soon."}
            {hasActiveFilters && (
              <Link href="?" className="ml-2 underline">
                Clear filters
              </Link>
            )}
          </p>
        </Card>
      )}

      {!error && items.length > 0 && (
        <>
          {novels.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-2xl">novels</h2>
              <ul className="neo-stagger grid gap-4 sm:grid-cols-2">
                {novels.map((item) => (
                  <RegionCard key={item.id} item={item} />
                ))}
              </ul>
            </section>
          )}
          {regions.length > novels.length && (
            <section className="space-y-3">
              <h2 className="text-2xl">regions</h2>
              <ul className="neo-stagger grid gap-4 sm:grid-cols-2">
                {regions
                  .filter((item) => item.storyIntro === null)
                  .map((item) => (
                    <RegionCard key={item.id} item={item} />
                  ))}
              </ul>
            </section>
          )}
          {zones.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-2xl">chapters</h2>
              <ul className="neo-stagger grid gap-4 sm:grid-cols-2">
                {zones.map((item) => (
                  <ZoneCard key={item.id} item={item} />
                ))}
              </ul>
            </section>
          )}
          {stages.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-2xl">activities</h2>
              <ul className="neo-stagger grid gap-4 sm:grid-cols-2">
                {stages.map((item) => (
                  <StageCard key={item.id} item={item} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
