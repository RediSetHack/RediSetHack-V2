import { Catalog, LoadError, StageStatus } from "../../catalog";
import { Card, XPPill } from "@/components/neo";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRegions, getStages, getZones, type Stage } from "@/lib/api-client";
import { isZoneCleared } from "@/lib/map-progress";

export default async function ZoneStagesPage({
  params,
}: Readonly<{ params: Promise<{ regionId: string; zoneId: string }> }>) {
  const { regionId, zoneId } = await params;
  const regionIdNumber = Number(regionId);
  const zoneIdNumber = Number(zoneId);
  if (!Number.isInteger(regionIdNumber) || !Number.isInteger(zoneIdNumber)) {
    notFound();
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const { getToken } = await auth();
  const token = await getToken();

  let stages: Stage[] = [];
  let regionName = "";
  let zoneName = "";
  let storyIntro: string | null = null;
  let loadError = false;
  try {
    const [stageList, regions, zones] = await Promise.all([
      getStages(apiUrl, token ?? "", zoneIdNumber),
      getRegions(apiUrl),
      getZones(apiUrl, regionIdNumber),
    ]);
    stages = stageList;
    const region = regions.find(({ id }) => id === regionIdNumber);
    const zone = zones.find(({ id }) => id === zoneIdNumber);
    regionName = region?.name ?? "";
    zoneName = zone?.name ?? "";
    storyIntro = region?.storyIntro ?? null;
  } catch {
    loadError = true;
  }

  const path = `/map/${regionIdNumber}`;
  const title = zoneName.toLowerCase() || "zone";
  return (
    <Catalog
      title={title}
      items={[
        { label: "map", href: "/map" },
        { label: regionName.toLowerCase() || "region", href: path },
        { label: title },
      ]}
    >
      {loadError ? (
        <LoadError message="Stages could not be loaded. Please try again." />
      ) : !stages.length ? (
        <p>This Zone has no Stages yet.</p>
      ) : (
        <>
          {storyIntro && <p className="max-w-prose text-lg">{storyIntro}</p>}
          <ol className="neo-stagger grid gap-5">
            {stages.map((stage, index) => {
              const locked = stage.status === "locked";
              const content = (
                <div className="flex flex-wrap items-center gap-4">
                  <h2 className="w-full text-xl sm:w-auto sm:flex-1">
                    {index + 1}. {stage.title.toLowerCase()}
                  </h2>
                  <StageStatus status={stage.status} />
                  <XPPill xp={stage.xpReward} />
                  {locked && (
                    <span className="w-full text-(--neo-muted)">
                      Locked — finish the previous Stage first.
                    </span>
                  )}
                </div>
              );
              return (
                <li key={stage.id}>
                  {locked ? (
                    <Card flat>{content}</Card>
                  ) : (
                    <Link
                      className="neo-card neo-press block"
                      href={`${path}/${zoneIdNumber}/${stage.id}`}
                    >
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
          {isZoneCleared(stages) ? (
            <Card className="bg-(--neo-teal)">
              <h2 className="text-xl">zone cleared</h2>
            </Card>
          ) : (
            <p>Finish a Stage to unlock the next one.</p>
          )}
        </>
      )}
      <Link className="neo-button neo-ghost neo-press" href={path}>
        back to zone list
      </Link>
    </Catalog>
  );
}
