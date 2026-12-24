import { Breadcrumb, Card, XPPill, Alert } from "@/components/neo";
import { LoadError, StageStatus } from "../../../catalog";
import { auth } from "@clerk/nextjs/server";
import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  hasUnsupportedBlock,
  renderLessonBlock,
} from "@/components/lesson-blocks";
import { UnsupportedBlockDialog } from "@/components/lesson-block-islands";
import { StageCompletion } from "@/components/stage-completion";
import {
  ApiError,
  getLesson,
  getProfile,
  getRegions,
  getZones,
  getStages,
  type Lesson,
} from "@/lib/api-client";
import { normalizeLessonBlocks } from "@/lib/lesson-blocks";

export default async function StagePage({
  params,
}: Readonly<{
  params: Promise<{ regionId: string; zoneId: string; stageId: string }>;
}>) {
  const { regionId, zoneId, stageId } = await params;
  const stageIdNumber = Number(stageId);
  const zoneIdNumber = Number(zoneId);
  const regionIdNumber = Number(regionId);
  if (
    !Number.isInteger(stageIdNumber) ||
    !Number.isInteger(zoneIdNumber) ||
    !Number.isInteger(regionIdNumber)
  ) {
    notFound();
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const { getToken } = await auth();
  const token = await getToken();

  let lesson: Lesson;
  let regionName = "";
  let zoneName = "";
  try {
    const [regions, zones] = await Promise.all([
      getRegions(apiUrl),
      getZones(apiUrl, regionIdNumber),
    ]);
    regionName = regions.find((r) => r.id === regionIdNumber)?.name ?? "";
    zoneName = zones.find((z) => z.id === zoneIdNumber)?.name ?? "";
  } catch {
    // non-fatal for breadcrumb
  }

  const zonePath = `/map/${regionIdNumber}/${zoneIdNumber}`;
  const crumbs = [
    { label: "map", href: "/map" },
    {
      label: regionName.toLowerCase() || "region",
      href: `/map/${regionIdNumber}`,
    },
    { label: zoneName.toLowerCase() || "zone", href: zonePath },
  ];
  const layout = "neo-page mx-auto max-w-3xl space-y-6 pb-10 wrap-anywhere";
  try {
    lesson = await getLesson(apiUrl, token ?? "", stageIdNumber);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    return (
      <section className={layout}>
        <Breadcrumb items={[...crumbs, { label: "lesson" }]} />
        {error instanceof ApiError && error.status === 403 ? (
          <Alert className="space-y-4">
            <h1 className="text-2xl">locked</h1>
            <p>
              This Stage is locked — finish the Stage before it to unlock the
              Lesson.
            </p>
            <Link className="neo-button neo-ghost neo-press" href={zonePath}>
              back to zone
            </Link>
          </Alert>
        ) : (
          <LoadError message="The Lesson could not be loaded. Please try again." />
        )}
      </section>
    );
  }
  const blocks = normalizeLessonBlocks(lesson.blocks);
  const completed = lesson.status === "completed";
  const [stages, totalXpBefore] = await Promise.all([
    getStages(apiUrl, token ?? "", zoneIdNumber).catch(() => []),
    // No XP animation is shown for an already-completed Stage, so skip the fetch.
    completed
      ? Promise.resolve(undefined)
      : getProfile(apiUrl, token ?? "")
          .then((profile) => profile.totalXp)
          .catch(() => undefined),
  ]);
  const stageIndex = stages.findIndex((stage) => stage.id === stageIdNumber);
  const nextStage = stageIndex < 0 ? undefined : stages[stageIndex + 1];
  const blockViews = await Promise.all(blocks.map(renderLessonBlock));

  return (
    <article className={layout}>
      <Breadcrumb items={[...crumbs, { label: lesson.title.toLowerCase() }]} />
      <Card className="p-4 sm:p-8">
        <header className="mb-6 flex flex-wrap items-center gap-4">
          <h1 className="w-full text-3xl sm:text-4xl">
            {lesson.title.toLowerCase()}
          </h1>
          <XPPill xp={lesson.xpReward} />
          <StageStatus status={lesson.status} />
        </header>
        {(!!lesson.competencies?.length || lesson.difficulty) && (
          <section aria-label="Learning objectives" className="mb-6 space-y-2">
            <h2 className="text-xl">learning objectives</h2>
            <p>{lesson.difficulty && `Difficulty: ${lesson.difficulty}`}</p>
            {lesson.competencies?.length ? (
              <ul className="list-disc pl-5">
                {lesson.competencies.map((c) => (
                  <li key={c.id}>{c.objective}</li>
                ))}
              </ul>
            ) : null}
          </section>
        )}
        <div className="flex flex-col gap-6 text-lg leading-relaxed">
          {blockViews.map((view, i) => (
            <Fragment key={`${blocks[i]!.kind}:${i}`}>{view}</Fragment>
          ))}
        </div>
        {hasUnsupportedBlock(blocks) && <UnsupportedBlockDialog />}
        <StageCompletion
          stageId={stageIdNumber}
          nextStagePath={
            nextStage
              ? `/map/${regionIdNumber}/${zoneIdNumber}/${nextStage.id}`
              : undefined
          }
          nextStageTitle={nextStage?.title}
          apiUrl={apiUrl}
          completed={lesson.status === "completed"}
          zonePath={zonePath}
          totalXpBefore={totalXpBefore}
        />
      </Card>
    </article>
  );
}
