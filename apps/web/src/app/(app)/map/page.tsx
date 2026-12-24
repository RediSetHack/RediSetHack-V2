import { Catalog, LoadError } from "./catalog";
import { Progress, IconBox } from "@/components/neo";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { getRegions, getStages, getZones, type Region } from "@/lib/api-client";
import { completionSummary } from "@/lib/map-progress";

type RegionCard = {
  region: Region;
  zoneCount: number;
  completed: number;
  total: number;
  percent: number;
};

export default async function MapPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const { getToken } = await auth();
  const token = await getToken();

  let cards: RegionCard[] = [];
  let loadError = false;
  try {
    const regions = await getRegions(apiUrl);
    const withStages = await Promise.all(
      regions.map(async (region) => {
        const zones = await getZones(apiUrl, region.id);
        const zoneStages = await Promise.all(
          zones.map((zone) =>
            token ? getStages(apiUrl, token, zone.id) : Promise.resolve([]),
          ),
        );
        return { region, zoneStages };
      }),
    );
    cards = withStages.map(({ region, zoneStages }) => {
      const { completed, total, percent } = completionSummary(zoneStages);
      return {
        region,
        zoneCount: zoneStages.length,
        completed,
        total,
        percent,
      };
    });
  } catch {
    loadError = true;
  }

  return (
    <Catalog title="choose a region">
      {loadError ? (
        <LoadError message="Regions could not be loaded. Please try again." />
      ) : !cards.length ? (
        <p>No Regions yet.</p>
      ) : (
        <ul className="neo-stagger grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(
            ({ region, zoneCount, completed, total, percent }, index) => (
              <li key={region.id}>
                <Link
                  href={`/map/${region.id}`}
                  className="neo-card neo-press flex h-full flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <IconBox
                      className={
                        [
                          "bg-(--neo-lavender)",
                          "bg-(--neo-pink)",
                          "bg-(--neo-yellow)",
                        ][index % 3]
                      }
                    >
                      {String(index + 1).padStart(2, "0")}
                    </IconBox>
                    <span>
                      {zoneCount} {zoneCount === 1 ? "Zone" : "Zones"}
                    </span>
                  </div>
                  <h2 className="text-2xl">{region.name.toLowerCase()}</h2>
                  {region.description && (
                    <p className="text-(--neo-muted)">{region.description}</p>
                  )}
                  <Progress
                    className="mt-auto"
                    value={completed}
                    max={Math.max(total, 1)}
                    label={region.name + " progress"}
                  />
                  <div className="flex flex-wrap justify-between gap-2">
                    <span>{percent}% complete</span>
                    <strong>enter →</strong>
                  </div>
                </Link>
              </li>
            ),
          )}
        </ul>
      )}
    </Catalog>
  );
}
