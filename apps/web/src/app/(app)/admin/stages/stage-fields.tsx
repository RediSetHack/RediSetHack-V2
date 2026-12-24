"use client";

import { Input, Select } from "@/components/neo";
import { FormField } from "@/components/admin/form-controls";
import { fieldText, nextSlug } from "@/lib/admin-helpers";
import type { LessonDraftBlock } from "@/components/admin/lesson-builder";

export type StageValues = {
  id: number;
  zoneId: number;
  title: string;
  slug: string;
  xpReward: number;
  sortOrder: number;
  lessonContent: LessonDraftBlock[];
};

export function stageInitial(
  stage?: {
    id: number;
    zoneId: number;
    title: string;
    slug: string;
    xpReward: number;
    sortOrder: number;
    lessonContent?: unknown;
  },
  presetZoneId?: number,
  toBlocks?: (blocks: readonly Record<string, unknown>[]) => LessonDraftBlock[],
): StageValues {
  const raw = Array.isArray(stage?.lessonContent) ? (stage!.lessonContent as Record<string, unknown>[]) : [];
  return {
    id: stage?.id ?? 0,
    zoneId: stage?.zoneId ?? presetZoneId ?? 0,
    title: stage?.title ?? "",
    slug: stage?.slug ?? "",
    xpReward: stage?.xpReward ?? 0,
    sortOrder: stage?.sortOrder ?? 0,
    lessonContent: toBlocks ? toBlocks(raw) : [],
  };
}

export function makeStageFields(
  zoneOptions: readonly { value: number; label: string }[],
  lessonBuilder: (
    blocks: LessonDraftBlock[],
    onChange: (next: LessonDraftBlock[]) => void,
    errors: Record<string, string>,
  ) => React.ReactNode,
) {
  return function StageFields({
    values,
    set,
    errors,
  }: Readonly<{
    values: Record<string, unknown>;
    set: (key: string, value: unknown) => void;
    errors: Record<string, string>;
  }>) {
    return (
      <div className="flex flex-col gap-4">
        <FormField id="stage-zone" label="Zone" required error={errors.zoneId}>
          <Select
            label={null}
            id="stage-zone"
            value={fieldText(values.zoneId, "0")}
            onChange={(event) => set("zoneId", Number(event.target.value))}
          >
            <option value="0">Select a Zone…</option>
            {zoneOptions.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="stage-title" label="Title" required error={errors.title}>
          <Input
            label={null}
            id="stage-title"
            value={fieldText(values.title, "")}
            onChange={(event) => {
              set("title", event.target.value);
              set("slug", nextSlug(values, "title", event.target.value));
            }}
          />
        </FormField>
        <FormField
          id="stage-slug"
          label="Slug"
          required
          error={errors.slug}
          hint={<span className="text-xs text-(--neo-muted)">Unique within the Zone.</span>}
        >
          <Input
            label={null}
            id="stage-slug"
            value={fieldText(values.slug, "")}
            onChange={(event) => set("slug", event.target.value)}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="stage-xp" label="XP reward" required error={errors.xpReward}>
            <Input
              label={null}
              id="stage-xp"
              type="number"
              min={0}
              value={Number(values.xpReward ?? 0)}
              onChange={(event) => set("xpReward", Number(event.target.value))}
            />
          </FormField>
          <FormField id="stage-sort" label="Sort order" error={errors.sortOrder}>
            <Input
              label={null}
              id="stage-sort"
              type="number"
              value={Number(values.sortOrder ?? 0)}
              onChange={(event) => set("sortOrder", Number(event.target.value))}
            />
          </FormField>
        </div>
        <div className="border-t-2 border-(--neo-ink) pt-4">
          {lessonBuilder(
            (values.lessonContent as LessonDraftBlock[]) ?? [],
            (next) => set("lessonContent", next),
            errors,
          )}
        </div>
      </div>
    );
  };
}

export function stageInput(
  values: Record<string, unknown>,
  toPayload: (blocks: readonly LessonDraftBlock[]) => unknown,
) {
  return {
    zoneId: Number(values.zoneId),
    title: fieldText(values.title, "").trim(),
    slug: fieldText(values.slug, "").trim(),
    xpReward: Number(values.xpReward ?? 0),
    sortOrder: Number(values.sortOrder ?? 0),
    lessonContent: toPayload((values.lessonContent as LessonDraftBlock[]) ?? []),
  };
}
