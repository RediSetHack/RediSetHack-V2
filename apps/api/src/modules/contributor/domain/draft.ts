import type { ContributorDraft, ContributorDraftKind, QuestQuestionAuthoring } from "@repo/contracts";

export type AuthoredLessonBlock = Extract<ContributorDraft, { kind: "stage" }>["lessonContent"][number];
type Difficulty = Extract<ContributorDraft, { kind: "ctf" }>["difficulty"];

/** What a draft proposes, per kind. The parent is fixed at creation; a CTF keeps only its flag's hash. */
export type DraftContent =
  | Pick<Extract<ContributorDraft, { kind: "stage" }>, "kind" | "zoneId" | "title" | "lessonContent" | "xpReward" | "quests">
  | { kind: "zone"; regionId: number; title: string; description: string }
  | { kind: "quest"; stageId: number; title: string; description: string; timeLimitSeconds: number; passingScore: number; questions: QuestQuestionAuthoring[] }
  | { kind: "ctf"; stageId: number; title: string; category: string; difficulty: Difficulty; brief: string; artifactName: string; artifact: string; flagHash: string };

export type DraftParent = { kind: ContributorDraftKind; id: number };

export function parentOf(content: DraftContent): DraftParent {
  switch (content.kind) {
    case "stage":
      return { kind: "stage", id: content.zoneId };
    case "zone":
      return { kind: "zone", id: content.regionId };
    default:
      return { kind: content.kind, id: content.stageId };
  }
}

/** The non-secret fields reviewers and owners may see; drops the CTF flag hash. */
export function publicContent(content: DraftContent): Record<string, unknown> {
  if (content.kind !== "ctf") return { ...content };
  const { flagHash: _secret, ...rest } = content;
  return rest;
}
