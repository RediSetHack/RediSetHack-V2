import { Catalog, LoadError } from "../catalog";
import { Card, Progress, Tag } from "@/components/neo";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findNovelResume } from "@/lib/novel-resume";
import { countCompleted } from "@/lib/map-progress";
import { getRegions, getStages, getZones } from "@/lib/api-client";

async function loadChapterStages(
  zones: Awaited<ReturnType<typeof getZones>>,
  apiUrl: string,
  token: string,
) {
  return Promise.all(
    zones.map(async (zone) => ({
      zone,
      stages: token ? await getStages(apiUrl, token, zone.id) : [],
    })),
  );
}

export default async function RegionZonesPage({
  params,
}: Readonly<{ params: Promise<{ regionId: string }> }>) {
  const { regionId } = await params;
  const regionIdNumber = Number(regionId);
  if (!Number.isInteger(regionIdNumber)) notFound();

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const { getToken } = await auth();
  const token = await getToken();
  let region: Awaited<ReturnType<typeof getRegions>>[number] | undefined;
  let chapterStages: Awaited<ReturnType<typeof loadChapterStages>> = [];
  let loadError = false;
  try {
    const [regions, zones] = await Promise.all([
      getRegions(apiUrl),
      getZones(apiUrl, regionIdNumber),
    ]);
    region = regions.find(({ id }) => id === regionIdNumber);
    chapterStages = await loadChapterStages(zones, apiUrl, token ?? "");
  } catch {
    loadError = true;
  }
  const items = [
    { label: "map", href: "/map" },
    { label: region?.name.toLowerCase() ?? "region" },
  ];
  if (loadError)
    return (
      <Catalog title="region" items={items}>
        <LoadError message="Catalog could not be loaded. Please try again." />
      </Catalog>
    );
  if (!region) notFound();
  const story = region.storyIntro;
  const resume = story && findNovelResume(chapterStages);
  return (
    <Catalog title={region.name} items={items}>
      {story ? (
        <Card className="space-y-4 bg-(--neo-lavender)">
          <h2 className="text-2xl">story</h2>
          <p className="max-w-prose text-lg">{story}</p>
          {resume && (
            <Link
              className="neo-button neo-primary neo-press"
              href={`/map/${region.id}/${resume.zone.id}/${resume.stage.id}`}
            >
              resume: {resume.zone.name} — {resume.stage.title}
            </Link>
          )}
        </Card>
      ) : (
        region.description && (
          <p className="max-w-prose text-lg">{region.description}</p>
        )
      )}
      <h2 className="text-2xl">{story ? "chapters" : "zones"}</h2>
      {!chapterStages.length ? (
        <p>No Zones in this Region.</p>
      ) : (
        <ol className="neo-stagger grid gap-5">
          {chapterStages.map(({ zone, stages }) => {
            const total = stages.length,
              done = countCompleted(stages);
            const state =
              total && done === total
                ? "completed"
                : stages.some((stage) => stage.status === "available")
                  ? "current"
                  : "not started";
            return (
              <li key={zone.id}>
                <Link
                  className="neo-card neo-press grid gap-4"
                  href={`/map/${region.id}/${zone.id}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-xl">
                      {story && `chapter ${zone.sortOrder}: `}
                      {zone.name.toLowerCase()}
                    </h3>
                    {story && <Tag>{state}</Tag>}
                  </div>
                  {zone.description && <p>{zone.description}</p>}
                  <Progress
                    value={done}
                    max={Math.max(total, 1)}
                    label={zone.name + " progress"}
                  />
                  <div className="flex flex-wrap justify-between gap-2">
                    <span>
                      {total} {total === 1 ? "Stage" : "Stages"} · {done} /{" "}
                      {total} completed
                    </span>
                    <strong>{story ? "open chapter" : "enter"} →</strong>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      <Link className="neo-button neo-ghost neo-press" href="/map">
        back to map
      </Link>
    </Catalog>
  );
}
