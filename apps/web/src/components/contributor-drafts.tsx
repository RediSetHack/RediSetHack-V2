"use client";

import { useAuth } from "@clerk/nextjs";
import { useMemo, useState, type ReactNode } from "react";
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
import { draftStatusChip } from "@/lib/draft-status";
import { FieldLabel, StatusChip, Window, Y2kButton, Y2kInput, Y2kSelect, Y2kTextarea } from "@/components/y2k";
import { FeedbackState } from "@/components/y2k-dialog";

function Field({ id, label, children }: Readonly<{ id: string; label: string; children: ReactNode }>) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
    </div>
  );
}

type ProposedQuest = DraftForm["quests"][number];

export function StageQuests({ quests, onChange }: Readonly<{ quests: ProposedQuest[]; onChange: (quests: ProposedQuest[]) => void }>) {
  return (
    <div className="space-y-4">
      {quests.map((quest, index) => {
        const id = `draft-quest-${index}`;
        const patch = (fields: Partial<ProposedQuest>) => onChange(quests.map((item, i) => i === index ? { ...item, ...fields } : item));
        return (
          <fieldset key={id} className="space-y-3 border-2 border-border p-3">
            <legend className="font-pixel text-xs">Quest {index + 1}</legend>
            <Field id={id} label="Quest title">
              <Y2kInput id={id} value={quest.title} onChange={(e) => patch({ title: e.target.value })} />
            </Field>
            <Field id={id + "-description"} label="Description (optional)">
              <Y2kTextarea id={id + "-description"} value={quest.description} onChange={(e) => patch({ description: e.target.value })} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              {([
                ["timeLimitSeconds", "Time limit (seconds)", 1, undefined],
                ["passingScore", "Passing score (%)", 0, 100],
                ["xpReward", "Quest XP", 0, 200],
              ] as const).map(([field, label, min, max]) => (
                <Field key={field} id={id + field} label={label}>
                  <Y2kInput id={id + field} type="number" min={min} max={max} value={quest[field]} onChange={(e) => patch({ [field]: Number(e.target.value) })} />
                </Field>
              ))}
            </div>
            <QuestionBuilder questions={quest.questions} onChange={(questions) => patch({ questions })} />
            <Y2kButton type="button" variant="danger" onClick={() => onChange(quests.filter((_, i) => i !== index))}>REMOVE QUEST</Y2kButton>
          </fieldset>
        );
      })}
      <Y2kButton type="button" variant="secondary" onClick={() => onChange([...quests, {
        title: "", description: "", timeLimitSeconds: 60, passingScore: 70, xpReward: 0, questions: [newQuestion()],
      }])}>ADD QUEST</Y2kButton>
    </div>
  );
}

/** The kind-specific part of the editor. */
function KindFields({ form, set, locked, isNew }: Readonly<{ form: DraftForm; set: (patch: Partial<DraftForm>) => void; locked: boolean; isNew: boolean }>) {
  const lessonErrors = useMemo(() => (form.kind === "stage" ? validateLessonBlocks(form.lesson) : {}), [form.kind, form.lesson]);
  switch (form.kind) {
    case "stage":
      return (
        <fieldset disabled={locked} className="space-y-2">
          <legend className="font-pixel text-[10px]">LESSON</legend>
          <p className="font-body text-xs font-bold text-muted-foreground">Add text, code, image and exercise blocks. Use PREVIEW LESSON to see it as learners will.</p>
          <LessonBuilder blocks={form.lesson} onChange={(lesson) => set({ lesson })} errors={lessonErrors} />
          <Field id="stage-xp" label="Proposed Stage XP">
            <Y2kInput id="stage-xp" type="number" min={0} max={100} value={form.xpReward} onChange={(e) => set({ xpReward: Number(e.target.value) })} />
          </Field>
          <StageQuests quests={form.quests} onChange={(quests) => set({ quests })} />
        </fieldset>
      );
    case "zone":
      return (
        <Field id="draft-description" label="Description">
          <Y2kTextarea id="draft-description" value={form.description} onChange={(e) => set({ description: e.target.value })} disabled={locked} rows={3} maxLength={2000} />
        </Field>
      );
    case "quest":
      return (
        <fieldset disabled={locked} className="space-y-3">
          <Field id="draft-description" label="Description">
            <Y2kTextarea id="draft-description" value={form.description} onChange={(e) => set({ description: e.target.value })} rows={2} maxLength={2000} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="draft-time-limit" label="Time limit (seconds)">
              <Y2kInput id="draft-time-limit" type="number" min={10} max={3600} value={form.timeLimitSeconds} onChange={(e) => set({ timeLimitSeconds: Number(e.target.value) })} />
            </Field>
            <Field id="draft-passing-score" label="Passing score (%)">
              <Y2kInput id="draft-passing-score" type="number" min={0} max={100} value={form.passingScore} onChange={(e) => set({ passingScore: Number(e.target.value) })} />
            </Field>
          </div>
          <QuestionBuilder questions={form.questions} onChange={(questions) => set({ questions })} />
        </fieldset>
      );
    case "ctf":
      return (
        <fieldset disabled={locked} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="draft-category" label="Category">
              <Y2kInput id="draft-category" value={form.category} onChange={(e) => set({ category: e.target.value })} placeholder="web, crypto, forensics…" maxLength={40} />
            </Field>
            <Field id="draft-difficulty" label="Difficulty">
              <Y2kSelect id="draft-difficulty" value={form.difficulty} onChange={(e) => set({ difficulty: e.target.value as CtfDifficulty })}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </Y2kSelect>
            </Field>
          </div>
          <Field id="draft-brief" label="Brief (what the player is told)">
            <Y2kTextarea id="draft-brief" value={form.brief} onChange={(e) => set({ brief: e.target.value })} rows={4} maxLength={4000} />
          </Field>
          <Field id="draft-artifact-name" label="Artifact file name">
            <Y2kInput id="draft-artifact-name" value={form.artifactName} onChange={(e) => set({ artifactName: e.target.value })} placeholder="page.html" maxLength={120} />
          </Field>
          <Field id="draft-artifact" label="Artifact content (where the flag is hidden)">
            <Y2kTextarea id="draft-artifact" value={form.artifact} onChange={(e) => set({ artifact: e.target.value })} rows={6} className="font-mono text-xs" />
          </Field>
          <Field id="draft-flag" label={isNew ? "Flag" : "Flag (leave blank to keep the saved one)"}>
            <Y2kInput id="draft-flag" type="password" autoComplete="off" value={form.flag} onChange={(e) => set({ flag: e.target.value })} placeholder="FLAG{...}" maxLength={200} />
          </Field>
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

  const open = (draft: ContributorDraftItem | null, kind: ContributorDraftKind = form.kind) => {
    setRegionId("");
    setSelectedId(draft?.id ?? null);
    setForm(draft ? formFromDraft(draft) : blankForm(kind));
    setErrors([]);
    setNotice(null);
  };

  const run = async (action: (token: string) => Promise<ContributorDraftItem>, done: string) => {
    setErrors([]);
    setNotice(null);
    try {
      const saved = await action((await getToken()) ?? "");
      setDrafts((all) => (all.some((d) => d.id === saved.id) ? all.map((d) => (d.id === saved.id ? saved : d)) : [...all, saved]));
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
      (token) => (selected ? updateContributorDraft(apiUrl, token, selected.id, toUpdateInput(form, selected.revision)) : createContributorDraft(apiUrl, token, toCreateInput(form))),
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
    void run((token) => submitContributorDraft(apiUrl, token, selected.id, selected.revision), "Revision {revision} submitted for review.");
  };

  const info = kindInfo(form.kind);

  return (
    <div className="space-y-4">
      <FeedbackState
        empty={drafts.length === 0}
        emptyTitle="DRAFTS"
        emptyMessage="No drafts yet. Propose a Zone, Stage, Quest or CTF challenge below."
      >
        <Window
          title="DRAFTS"
          actions={
            <Y2kButton variant="secondary" onClick={() => open(null)}>
              NEW DRAFT
            </Y2kButton>
          }
        >
          <ul className="space-y-4">
            {drafts.map((draft) => {
              const status = draftStatusChip(draft.status);
              return (
                <li key={draft.id}>
                  <Window title={draft.title} actions={<StatusChip status={status.chip} label={status.label} />}>
                    <p className="font-body text-xs font-bold text-muted-foreground">
                      {kindInfo(draft.kind).label} · Rev {draft.revision} · {parentLabel(draft)}
                    </p>
                    <div className="mt-3 flex justify-end">
                      <Y2kButton variant="secondary" onClick={() => open(draft)}>
                        OPEN DRAFT
                      </Y2kButton>
                    </div>
                  </Window>
                </li>
              );
            })}
          </ul>
        </Window>
      </FeedbackState>

      <Window title={selected ? `EDIT ${info.label.toUpperCase()} DRAFT #${selected.id}` : "NEW DRAFT"}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {selected === null ? (
            <div role="radiogroup" aria-label="What do you want to propose?" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DRAFT_KINDS.map((entry) => (
                <button
                  key={entry.kind}
                  type="button"
                  role="radio"
                  aria-checked={form.kind === entry.kind}
                  onClick={() => open(null, entry.kind)}
                  className={`border-2 border-border p-2 text-left ${form.kind === entry.kind ? "bg-accent shadow-[2px_2px_0_var(--border)]" : "bg-window-body hover:brightness-95"}`}
                >
                  <span className="block font-pixel text-[10px]">{entry.label.toUpperCase()}</span>
                  <span className="block font-body text-xs">{entry.blurb}</span>
                </button>
              ))}
            </div>
          ) : null}
          {locked && <p className="font-body text-sm font-bold text-muted-foreground">This revision was submitted for review and can no longer be changed.</p>}
          {selected?.status === "revision-needed" && (
            <p className="font-body text-sm font-bold text-muted-foreground">A reviewer requested changes. Save an updated revision and submit it for review again.</p>
          )}
          {!selected && form.kind === "stage" && (
            <Field id="draft-region" label="Region on the map">
              <Y2kSelect
                id="draft-region"
                value={regionId}
                disabled={catalog.loading || catalog.error}
                onChange={(event) => {
                  setRegionId(event.target.value);
                  set({ parentId: null });
                }}
              >
                <option value="">{catalog.loading ? "Loading the map…" : catalog.error ? "Could not load the map" : "Choose a region…"}</option>
                {catalog.regions.map((region) => (
                  <option key={region.id} value={region.id}>{region.name}</option>
                ))}
              </Y2kSelect>
            </Field>
          )}
          <Field id="draft-parent" label={`${info.parent === "region" ? "Region" : info.parent === "zone" ? "Zone" : "Stage"} on the map`}>
            {selected ? (
              <p id="draft-parent" className="font-body text-sm">{parentLabel(selected)}</p>
            ) : (
              <Y2kSelect id="draft-parent" value={form.parentId ?? ""} onChange={(e) => set({ parentId: e.target.value ? Number(e.target.value) : null })} disabled={catalog.loading || (form.kind === "stage" && !regionId)}>
                <option value="">{catalog.loading ? "Loading the map…" : catalog.error ? "Could not load the map" : `Choose a ${info.parent}…`}</option>
                {parents.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Y2kSelect>
            )}
          </Field>
          <Field id="draft-title" label={form.kind === "zone" ? "Zone name" : "Title"}>
            <Y2kInput id="draft-title" value={form.title} onChange={(e) => set({ title: e.target.value })} disabled={locked} maxLength={120} />
          </Field>
          <KindFields form={form} set={set} locked={locked} isNew={selected === null} />
          {errors.length > 0 && (
            <ul role="alert" className="list-disc pl-5 font-body text-sm font-bold text-btn-danger">
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
          {notice && <output className="block font-body text-sm font-bold">{notice}</output>}
          <div className="flex flex-wrap gap-2">
            <Y2kButton type="submit" disabled={locked}>
              SAVE
            </Y2kButton>
            {selected && (
              <Y2kButton type="button" variant="secondary" disabled={locked} onClick={submit}>
                SUBMIT REV {selected.revision}
              </Y2kButton>
            )}
          </div>
        </form>
      </Window>
    </div>
  );
}
