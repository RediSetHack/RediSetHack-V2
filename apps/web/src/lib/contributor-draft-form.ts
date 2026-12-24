import { StageProposalSchema, type StageProposal, type ContributorDraftKind, type CreateContributorDraft, type UpdateContributorDraft } from "@repo/contracts";
import { toDraftBlocks, toLessonPayload, validateLessonBlocks, type LessonDraftBlock } from "@/components/admin/lesson-builder";
import { newQuestion, validateQuestionSet, type AdminQuestion } from "@/lib/admin-helpers";
import type { ContributorDraftItem, Region, Stage, Zone } from "@/lib/api-client";

export type CtfDifficulty = "beginner" | "intermediate" | "advanced";

/** Everything the contributor editor can hold; only the current kind's fields are sent. */
export type DraftForm = StageProposal & {
  kind: ContributorDraftKind;
  /** Region for a Zone, Zone for a Stage, Stage for a Quest or CTF. Fixed once the draft exists. */
  parentId: number | null;
  title: string;
  description: string;
  lesson: LessonDraftBlock[];
  timeLimitSeconds: number;
  passingScore: number;
  questions: AdminQuestion[];
  category: string;
  difficulty: CtfDifficulty;
  brief: string;
  artifactName: string;
  artifact: string;
  /** Write-only: blank on an existing CTF draft keeps the saved flag. */
  flag: string;
};

export const DRAFT_KINDS: readonly { kind: ContributorDraftKind; label: string; parent: "region" | "zone" | "stage"; blurb: string }[] = [
  { kind: "zone", label: "Zone", parent: "region", blurb: "A new chapter in a Region of the map." },
  { kind: "stage", label: "Stage", parent: "zone", blurb: "A Lesson with optional Quests and proposed XP." },
  { kind: "quest", label: "Quest", parent: "stage", blurb: "A timed multiple-choice quiz for a Stage." },
  { kind: "ctf", label: "CTF", parent: "stage", blurb: "A capture-the-flag challenge linked to a Stage." },
];

export const kindInfo = (kind: ContributorDraftKind) => DRAFT_KINDS.find((entry) => entry.kind === kind)!;

export function blankForm(kind: ContributorDraftKind): DraftForm {
  return {
    kind,
    parentId: null,
    xpReward: 0,
    quests: [],
    title: "",
    description: "",
    lesson: toDraftBlocks([{ type: "text", content: "" }]),
    timeLimitSeconds: 300,
    passingScore: 70,
    questions: [newQuestion()],
    category: "",
    difficulty: "beginner",
    brief: "",
    artifactName: "",
    artifact: "",
    flag: "",
  };
}

export function parentIdOf(draft: ContributorDraftItem): number {
  return draft.kind === "stage" ? draft.zoneId : draft.kind === "zone" ? draft.regionId : draft.stageId;
}

/** The editor state for a saved draft. */
export function formFromDraft(draft: ContributorDraftItem): DraftForm {
  const form = { ...blankForm(draft.kind), parentId: parentIdOf(draft), title: draft.title };
  switch (draft.kind) {
    case "stage":
      return { ...form, xpReward: draft.xpReward, quests: draft.quests, lesson: toDraftBlocks(draft.lessonContent as Record<string, unknown>[]) };
    case "zone":
      return { ...form, description: draft.description };
    case "quest":
      return { ...form, description: draft.description, timeLimitSeconds: draft.timeLimitSeconds, passingScore: draft.passingScore, questions: draft.questions.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o })) })) };
    case "ctf":
      return { ...form, category: draft.category, difficulty: draft.difficulty, brief: draft.brief, artifactName: draft.artifactName, artifact: draft.artifact };
  }
}

/** Problems to fix before saving, in reading order. `isNew` makes the CTF flag required. */
export function validateForm(form: DraftForm, isNew: boolean): string[] {
  const errors: string[] = [];
  if (isNew && form.parentId === null) errors.push(`Pick a ${kindInfo(form.kind).parent} for this ${kindInfo(form.kind).label}.`);
  if (!form.title.trim()) errors.push("Title is required.");
  if (form.kind === "stage" && Object.keys(validateLessonBlocks(form.lesson)).length > 0) errors.push("Fix the highlighted lesson blocks.");
  if (form.kind === "stage") {
    const proposal = StageProposalSchema.safeParse(form);
    if (!proposal.success) {
      for (const issue of proposal.error.issues) {
        const [, index, field] = issue.path;
        if (typeof index !== "number") errors.push("Stage XP must be a whole number from 0 to 100.");
        else {
          const label = { title: "Title", timeLimitSeconds: "Time limit", passingScore: "Passing score", xpReward: "Quest XP", questions: "Questions" }[String(field)] ?? "Quest";
          errors.push(`Quest ${index + 1} · ${label}: ${issue.message}`);
        }
      }
    }
  }
  if (form.kind === "quest") {
    if (form.timeLimitSeconds < 10 || form.timeLimitSeconds > 3600) errors.push("Time limit must be between 10 and 3600 seconds.");
    if (form.passingScore < 0 || form.passingScore > 100) errors.push("Passing score must be between 0 and 100.");
    errors.push(...validateQuestionSet(form.questions));
  }
  if (form.kind === "ctf") {
    if (!form.category.trim()) errors.push("Category is required.");
    if (!form.brief.trim()) errors.push("Brief is required.");
    if (!form.artifactName.trim()) errors.push("Artifact name is required.");
    if (!form.artifact.trim()) errors.push("Artifact content is required.");
    if (isNew && !form.flag.trim()) errors.push("Flag is required.");
  }
  return errors;
}

function body(form: DraftForm) {
  switch (form.kind) {
    case "stage":
      // The builder only offers authored block types; the API re-validates them.
      return { kind: "stage" as const, title: form.title, xpReward: form.xpReward, quests: form.quests, lessonContent: toLessonPayload(form.lesson) as Extract<CreateContributorDraft, { kind: "stage" }>["lessonContent"] };
    case "zone":
      return { kind: "zone" as const, title: form.title, description: form.description };
    case "quest":
      return { kind: "quest" as const, title: form.title, description: form.description, timeLimitSeconds: form.timeLimitSeconds, passingScore: form.passingScore, questions: form.questions };
    case "ctf":
      return {
        kind: "ctf" as const,
        title: form.title,
        category: form.category,
        difficulty: form.difficulty,
        brief: form.brief,
        artifactName: form.artifactName,
        artifact: form.artifact,
        ...(form.flag.trim() ? { flag: form.flag } : {}),
      };
  }
}

export function toCreateInput(form: DraftForm): CreateContributorDraft {
  const parentId = form.parentId ?? 0;
  const b = body(form);
  switch (b.kind) {
    case "stage":
      return { ...b, zoneId: parentId };
    case "zone":
      return { ...b, regionId: parentId };
    case "quest":
      return { ...b, stageId: parentId };
    case "ctf":
      return { ...b, flag: b.flag ?? "", stageId: parentId };
  }
}

export function toUpdateInput(form: DraftForm, revision: number): UpdateContributorDraft {
  return { ...body(form), revision } as UpdateContributorDraft;
}

export type ParentOption = { id: number; label: string };

/** The places a draft of this kind can be attached to, labelled with their map path. */
export function parentOptions(kind: ContributorDraftKind, catalog: Readonly<{ regions: readonly Region[]; zones: readonly Zone[]; stages: readonly Stage[] }>): ParentOption[] {
  const region = new Map(catalog.regions.map((r) => [r.id, r.name]));
  const zone = new Map(catalog.zones.map((z) => [z.id, z]));
  switch (kindInfo(kind).parent) {
    case "region":
      return catalog.regions.map((r) => ({ id: r.id, label: r.name }));
    case "zone":
      return catalog.zones.map((z) => ({ id: z.id, label: `${region.get(z.regionId) ?? "Region"} › ${z.name}` }));
    case "stage":
      return catalog.stages.map((s) => {
        const z = zone.get(s.zoneId);
        return { id: s.id, label: `${z ? `${region.get(z.regionId) ?? "Region"} › ${z.name}` : "Zone"} › ${s.title}` };
      });
  }
}

/** Where a draft attaches, e.g. "Python › Loops › While loops"; falls back to the id while the map loads. */
export function parentLabel(draft: ContributorDraftItem, catalog: Parameters<typeof parentOptions>[1]): string {
  return parentOptions(draft.kind, catalog).find((option) => option.id === parentIdOf(draft))?.label ?? `#${parentIdOf(draft)}`;
}
