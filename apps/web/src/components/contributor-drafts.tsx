"use client";

import { useAuth } from "@clerk/nextjs";
import { useMemo, useRef, useState } from "react";
import type { ContributorDraftKind } from "@repo/contracts";
import { LessonBuilder, validateLessonBlocks } from "@/components/admin/lesson-builder";
import { QuestionBuilder } from "@/components/admin/question-builder";
import { useCatalog, useToken } from "@/components/admin/use-catalog";
import {
  ApiError,
  createContributorDraft,
  submitContributorDraft,
  updateContributorDraft,
  type ContributorDraftItem,
} from "@/lib/api-client";
import {
  DRAFT_KINDS,
  blankForm,
  formFromDraft,
  kindInfo,
  parentLabel as labelParent,
  parentOptions,
  toCreateInput,
  toUpdateInput,
  validateForm,
  type CtfDifficulty,
  type DraftForm,
} from "@/lib/contributor-draft-form";
import { newQuestion } from "@/lib/admin-helpers";
import { draftStatusLabel } from "@/lib/draft-status";
import { Button, Card, Input, RadioCard, Select, Tag, Textarea, Alert } from "@/components/neo";

type ProposedQuest = DraftForm["quests"][number];

export function StageQuests({
  quests,
  onChange,
}: Readonly<{ quests: ProposedQuest[]; onChange: (quests: ProposedQuest[]) => void }>) {
  return (
    <div className="space-y-4">
      {quests.map((quest, index) => {
        const id = `draft-quest-${index}`;
        const patch = (fields: Partial<ProposedQuest>) =>
          onChange(quests.map((item, i) => (i === index ? { ...item, ...fields } : item)));
        return (
          <fieldset key={id} className="min-w-0 space-y-3 rounded-(--neo-radius-md) border-2 border-(--neo-ink) p-3">
            <legend className="font-bold text-base">quest {index + 1}</legend>
            <Input label="Quest title" id={id} value={quest.title} onChange={(e) => patch({ title: e.target.value })} />

            <Textarea
              label="Description (optional)"
              id={id + "-description"}
              value={quest.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["timeLimitSeconds", "Time limit (seconds)", 1, undefined],
                  ["passingScore", "Passing score (%)", 0, 100],
                  ["xpReward", "Quest XP", 0, 200],
                ] as const
              ).map(([field, label, min, max]) => (
                <Input
                  key={field}
                  label={label}
                  id={id + field}
                  type="number"
                  min={min}
                  max={max}
                  value={quest[field]}
                  onChange={(e) => patch({ [field]: Number(e.target.value) })}
                />
              ))}
            </div>
            <QuestionBuilder questions={quest.questions} onChange={(questions) => patch({ questions })} />
            <Button type="button" variant="danger" onClick={() => onChange(quests.filter((_, i) => i !== index))}>
              remove quest
            </Button>
          </fieldset>
        );
      })}
      <Button
        type="button"
        variant="ghost"
        onClick={() =>
          onChange([
            ...quests,
            {
              title: "",
              description: "",
              timeLimitSeconds: 60,
              passingScore: 70,
              xpReward: 0,
              questions: [newQuestion()],
            },
          ])
        }
      >
        add quest
      </Button>
    </div>
  );
}

/** The kind-specific part of the editor. */
function KindFields({
  form,
  set,
  locked,
  isNew,
}: Readonly<{ form: DraftForm; set: (patch: Partial<DraftForm>) => void; locked: boolean; isNew: boolean }>) {
  const lessonErrors = useMemo(
    () => (form.kind === "stage" ? validateLessonBlocks(form.lesson) : {}),
    [form.kind, form.lesson],
  );
  switch (form.kind) {
    case "stage":
      return (
        <fieldset disabled={locked} className="min-w-0 space-y-2">
          <legend className="font-semibold text-sm">lesson</legend>
          <p className="text-sm text-(--neo-muted)">
            Add text, code, images and exercises. Preview the lesson to see what learners will see.
          </p>
          <LessonBuilder blocks={form.lesson} onChange={(lesson) => set({ lesson })} errors={lessonErrors} />
          <Input
            label="Proposed Stage XP"
            id="stage-xp"
            type="number"
            min={0}
            max={100}
            value={form.xpReward}
            onChange={(e) => set({ xpReward: Number(e.target.value) })}
          />
          <StageQuests quests={form.quests} onChange={(quests) => set({ quests })} />
        </fieldset>
      );
    case "zone":
      return (
        <Textarea
          label="Description"
          id="draft-description"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          disabled={locked}
          rows={3}
          maxLength={2000}
        />
      );
    case "quest":
      return (
        <fieldset disabled={locked} className="min-w-0 space-y-3">
          <Textarea
            label="Description"
            id="draft-description"
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            rows={2}
            maxLength={2000}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Time limit (seconds)"
              id="draft-time-limit"
              type="number"
              min={10}
              max={3600}
              value={form.timeLimitSeconds}
              onChange={(e) => set({ timeLimitSeconds: Number(e.target.value) })}
            />
            <Input
              label="Passing score (%)"
              id="draft-passing-score"
              type="number"
              min={0}
              max={100}
              value={form.passingScore}
              onChange={(e) => set({ passingScore: Number(e.target.value) })}
            />
          </div>
          <QuestionBuilder questions={form.questions} onChange={(questions) => set({ questions })} />
        </fieldset>
      );
    case "ctf":
      return (
        <fieldset disabled={locked} className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Category"
              id="draft-category"
              value={form.category}
              onChange={(e) => set({ category: e.target.value })}
              placeholder="web, crypto, forensics…"
              maxLength={40}
            />
            <Select
              label="Difficulty"
              id="draft-difficulty"
              value={form.difficulty}
              onChange={(e) => set({ difficulty: e.target.value as CtfDifficulty })}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </Select>
          </div>
          <Textarea
            label="Brief (what the player is told)"
            id="draft-brief"
            value={form.brief}
            onChange={(e) => set({ brief: e.target.value })}
            rows={4}
            maxLength={4000}
          />
          <Input
            label="Artifact file name"
            id="draft-artifact-name"
            value={form.artifactName}
            onChange={(e) => set({ artifactName: e.target.value })}
            placeholder="page.html"
            maxLength={120}
          />
          <Textarea
            label="Artifact content (where the flag is hidden)"
            id="draft-artifact"
            value={form.artifact}
            onChange={(e) => set({ artifact: e.target.value })}
            rows={6}
            className="font-mono text-xs"
          />
          <Input
            label={isNew ? "Flag" : "Flag (leave blank to keep the saved one)"}
            id="draft-flag"
            type="password"
            autoComplete="off"
            value={form.flag}
            onChange={(e) => set({ flag: e.target.value })}
            placeholder="FLAG{...}"
            maxLength={200}
          />
        </fieldset>
      );
  }
}

export function ContributorDrafts({ apiUrl, initial }: Readonly<{ apiUrl: string; initial: ContributorDraftItem[] }>) {
  const { getToken } = useAuth();
  const catalog = useCatalog(useToken(), { stages: true });
  const [drafts, setDrafts] = useState(initial);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [regionId, setRegionId] = useState("");
  const [form, setForm] = useState<DraftForm>(() => blankForm("stage"));
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const selected = drafts.find((d) => d.id === selectedId) ?? null;
  const locked = selected !== null && selected.status !== "draft" && selected.status !== "revision-needed";
  const set = (patch: Partial<DraftForm>) => setForm((current) => ({ ...current, ...patch }));
  const parents = useMemo(() => {
    if (form.kind !== "stage") return parentOptions(form.kind, catalog);
    return catalog.zones
      .filter((zone) => String(zone.regionId) === regionId)
      .map((zone) => ({ id: zone.id, label: zone.name }));
  }, [form.kind, catalog, regionId]);
  const parentLabel = (draft: ContributorDraftItem) => labelParent(draft, catalog);

  const unsaved = useRef<Partial<Record<ContributorDraftKind, DraftForm>>>({});
  const switchKind = (kind: ContributorDraftKind) => {
    unsaved.current[form.kind] = form;
    setForm(unsaved.current[kind] ?? blankForm(kind));
    setErrors([]);
    setNotice(null);
  };

  const open = (draft: ContributorDraftItem | null) => {
    unsaved.current = {};
    setRegionId("");
    setSelectedId(draft?.id ?? null);
    setForm(draft ? formFromDraft(draft) : blankForm(form.kind));
    setErrors([]);
    setNotice(null);
  };

  const run = async (action: (token: string) => Promise<ContributorDraftItem>, done: string) => {
    setErrors([]);
    setNotice(null);
    try {
      const saved = await action((await getToken()) ?? "");
      setDrafts((all) =>
        all.some((d) => d.id === saved.id) ? all.map((d) => (d.id === saved.id ? saved : d)) : [...all, saved],
      );
      unsaved.current = {};
      setSelectedId(saved.id);
      setForm(formFromDraft(saved));
      setNotice(done.replace("{revision}", String(saved.revision)));
    } catch (e) {
      setErrors([e instanceof ApiError ? e.message : "Something went wrong. Try again."]);
    }
  };

  const save = () => {
    const problems = validateForm(form, selected === null);
    if (problems.length > 0) {
      setErrors(problems);
      return;
    }
    void run(
      (token) =>
        selected
          ? updateContributorDraft(apiUrl, token, selected.id, toUpdateInput(form, selected.revision))
          : createContributorDraft(apiUrl, token, toCreateInput(form)),
      "Saved as revision {revision}.",
    );
  };
  const submit = () => {
    if (!selected) return;
    if (selected.kind === "stage") {
      const problems = validateForm(form, false);
      if (problems.length) return setErrors(problems);
      const saved = toUpdateInput(formFromDraft(selected), selected.revision);
      if (JSON.stringify(saved) !== JSON.stringify(toUpdateInput(form, selected.revision))) {
        return setErrors(["Save your changes before submitting this revision."]);
      }
    }
    void run(
      (token) => submitContributorDraft(apiUrl, token, selected.id, selected.revision),
      "Revision {revision} submitted for review.",
    );
  };

  const info = kindInfo(form.kind);

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">your drafts</h2>
          {drafts.length > 0 && (
            <Button variant="ghost" onClick={() => open(null)}>
              new draft
            </Button>
          )}
        </div>
        {drafts.length === 0 ? (
          <p>No drafts yet. Propose a Zone, Stage, Quest or CTF challenge below.</p>
        ) : (
          <ul className="divide-y-2 divide-(--neo-ink)">
            {drafts.map((draft) => (
              <li key={draft.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1 basis-48 wrap-anywhere">
                  <p className="font-bold">{draft.title}</p>
                  <p className="text-sm text-(--neo-muted)">
                    {kindInfo(draft.kind).label} · Rev {draft.revision} · {parentLabel(draft)}
                  </p>
                </div>
                <Tag>{draftStatusLabel(draft.status)}</Tag>
                <Button variant="ghost" onClick={() => open(draft)}>
                  open draft
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="space-y-4">
        <h2 className="text-xl font-extrabold">
          {selected ? `edit ${info.label.toLowerCase()} draft #${selected.id}` : "new draft"}
        </h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {selected === null ? (
            <div
              role="radiogroup"
              aria-label="What do you want to propose?"
              className="grid gap-3 min-[480px]:grid-cols-2 md:grid-cols-4"
            >
              {DRAFT_KINDS.map((entry) => (
                <RadioCard
                  className="justify-start [&_input]:shrink-0"
                  key={entry.kind}
                  name="draft-kind"
                  checked={form.kind === entry.kind}
                  onChange={() => switchKind(entry.kind)}
                  label={
                    <span>
                      <strong className="block">{entry.label}</strong>
                      <span className="block text-sm font-normal">{entry.blurb}</span>
                    </span>
                  }
                />
              ))}
            </div>
          ) : null}
          {locked && (
            <p className="text-sm font-bold text-(--neo-muted)">
              This revision was submitted for review and can no longer be changed.
            </p>
          )}
          {selected?.status === "revision-needed" && (
            <p className="text-sm font-bold text-(--neo-muted)">
              A reviewer requested changes. Save an updated revision and submit it for review again.
            </p>
          )}
          {!selected && form.kind === "stage" && (
            <Select
              label="Region on the map"
              id="draft-region"
              value={regionId}
              disabled={catalog.loading || catalog.error}
              onChange={(event) => {
                setRegionId(event.target.value);
                set({ parentId: null });
              }}
            >
              <option value="">
                {catalog.loading ? "Loading the map…" : catalog.error ? "Could not load the map" : "Choose a region…"}
              </option>
              {catalog.regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </Select>
          )}
          {selected ? (
            <p className="text-sm">
              <strong>On the map</strong> · {parentLabel(selected)}
            </p>
          ) : (
            <Select
              label={`${info.parent === "region" ? "Region" : info.parent === "zone" ? "Zone" : "Stage"} on the map`}
              id="draft-parent"
              value={form.parentId ?? ""}
              onChange={(e) => set({ parentId: e.target.value ? Number(e.target.value) : null })}
              disabled={catalog.loading || (form.kind === "stage" && !regionId)}
            >
              <option value="">
                {catalog.loading
                  ? "Loading the map…"
                  : catalog.error
                    ? "Could not load the map"
                    : `Choose a ${info.parent}…`}
              </option>
              {parents.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
          <Input
            label={form.kind === "zone" ? "Zone name" : "Title"}
            id="draft-title"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            disabled={locked}
            maxLength={120}
          />
          <KindFields form={form} set={set} locked={locked} isNew={selected === null} />
          {errors.length > 0 && (
            <Alert>
              <ul className="list-disc pl-5 text-sm font-bold text-(--neo-ink)">
                {errors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </Alert>
          )}
          {notice && <output className="block text-sm font-bold">{notice}</output>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={locked}>
              save
            </Button>
            {selected && (
              <Button type="button" variant="ghost" disabled={locked} onClick={submit}>
                submit rev {selected.revision}
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
