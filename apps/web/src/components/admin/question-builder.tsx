"use client";

import { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { Card, RadioCard, Button, Input, Textarea, Dialog } from "@/components/neo";
import { FormField } from "@/components/admin/form-controls";
import { newId, validateQuestionSet, type AdminQuestion } from "@/lib/admin-helpers";

export const QUESTION_MIN_OPTIONS = 2;
export const QUESTION_MAX_OPTIONS = 6;

export function optionLetter(index: number): string {
  return String.fromCodePoint(65 + index);
}

function QuestionCard({
  question,
  index,
  total,
  onChange,
  onMove,
  onDelete,
}: Readonly<{
  question: AdminQuestion;
  index: number;
  total: number;
  onChange: (next: AdminQuestion) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}>) {
  const controlId = useId();
  const patchOption = (optionId: string, text: string) =>
    onChange({
      ...question,
      options: question.options.map((option) => (option.id === optionId ? { ...option, text } : option)),
    });

  const removeOption = (optionId: string) => {
    if (question.options.length <= QUESTION_MIN_OPTIONS) return;
    const options = question.options.filter((option) => option.id !== optionId);
    const correctOptionId = question.correctOptionId === optionId ? options[0]!.id : question.correctOptionId;
    onChange({ ...question, options, correctOptionId });
  };

  const addOption = () => {
    if (question.options.length >= QUESTION_MAX_OPTIONS) return;
    onChange({ ...question, options: [...question.options, { id: newId("opt"), text: "" }] });
  };

  return (
    <div className="border-2 border-(--neo-ink) bg-(--neo-surface) p-3 rounded-(--neo-radius-md)">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm leading-relaxed text-(--neo-ink)">
          Question {index + 1} of {total}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label="Move question up"
          >
            <ArrowUp aria-hidden="true" className="size-3" />
          </Button>
          <Button
            variant="ghost"
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label="Move question down"
          >
            <ArrowDown aria-hidden="true" className="size-3" />
          </Button>
          <Button variant="danger" type="button" onClick={onDelete} aria-label="Delete question">
            <Trash2 aria-hidden="true" className="size-3" />
          </Button>
        </div>
      </div>

      <FormField id={`q-${controlId}-prompt`} label="Prompt" required>
        <Textarea
          label={null}
          id={`q-${controlId}-prompt`}
          value={question.prompt}
          onChange={(event) => onChange({ ...question, prompt: event.target.value })}
        />
      </FormField>

      <fieldset className="mt-3">
        <legend className="text-sm font-semibold text-(--neo-muted)">Options (mark one correct)</legend>
        <ul className="mt-1 flex flex-col gap-2">
          {question.options.map((option, optionIndex) => (
            <li key={option.id} className="flex items-center gap-3 [&_.neo-field]:min-w-0 [&_.neo-field]:flex-1">
              <RadioCard
                label={optionLetter(optionIndex)}
                name={`correct-${controlId}`}
                checked={question.correctOptionId === option.id}
                onChange={() => onChange({ ...question, correctOptionId: option.id })}
                aria-label={`Mark option ${optionLetter(optionIndex)} correct`}
                className="shrink-0 px-2"
              />
              <Input
                label={null}
                value={option.text}
                onChange={(event) => patchOption(option.id, event.target.value)}
                aria-label={`Option ${optionLetter(optionIndex)} text`}
              />
              <Button
                variant="ghost"
                type="button"
                onClick={() => removeOption(option.id)}
                disabled={question.options.length <= QUESTION_MIN_OPTIONS}
                aria-label={`Delete option ${optionLetter(optionIndex)}`}
              >
                <Trash2 aria-hidden="true" className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="ghost"
          type="button"
          onClick={addOption}
          disabled={question.options.length >= QUESTION_MAX_OPTIONS}
          className="mt-2"
        >
          <Plus aria-hidden="true" className="size-3" /> add option
        </Button>
      </fieldset>
    </div>
  );
}

/**
 * The Quest question builder: ordered, reorderable question cards with 2–6
 * options each. Save is blocked by `validateQuestionSet` errors (rendered by
 * the caller); preview quest renders the read-only session shape.
 */
export function QuestionBuilder({
  questions,
  onChange,
}: Readonly<{ questions: readonly AdminQuestion[]; onChange: (next: AdminQuestion[]) => void }>) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const errors = useMemo(() => validateQuestionSet(questions), [questions]);

  const replace = (index: number, next: AdminQuestion) =>
    onChange(questions.map((question, i) => (i === index ? next : question)));
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    onChange(next);
  };

  const newQuestion = (): AdminQuestion => {
    const first = { id: newId("opt"), text: "" };
    const second = { id: newId("opt"), text: "" };
    return { id: newId("q"), prompt: "", options: [first, second], correctOptionId: first.id };
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-(--neo-muted)">Questions ({questions.length})</span>
        <Button variant="ghost" onClick={() => setPreviewOpen(true)} disabled={questions.length === 0}>
          preview quest
        </Button>
      </div>

      {questions.length === 0 ? (
        <p className="border-2 border-dashed border-(--neo-ink) p-4 text-center text-sm font-bold text-(--neo-muted)">
          No questions yet — add the first one.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {questions.map((question, index) => (
            <li key={question.id}>
              <QuestionCard
                question={question}
                index={index}
                total={questions.length}
                onChange={(next) => replace(index, next)}
                onMove={(direction) => move(index, direction)}
                onDelete={() => onChange(questions.filter((_, i) => i !== index))}
              />
            </li>
          ))}
        </ol>
      )}

      <Button variant="ghost" onClick={() => onChange([...questions, newQuestion()])}>
        <Plus aria-hidden="true" className="size-3" /> add question
      </Button>

      {errors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 border-2 border-(--neo-ink) bg-(--neo-pink)/40 p-3">
          {errors.map((error) => (
            <li key={error} className="text-xs font-bold text-(--neo-ink)">
              {error}
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="quest preview"

        actions={
          <Button variant="ghost" onClick={() => setPreviewOpen(false)}>
            close
          </Button>
        }
      >
        <Card flat className="w-full p-3">
          <ol className="flex flex-col gap-4">
            {questions.map((question, index) => (
              <li key={question.id}>
                <p className="font-bold text-sm leading-relaxed">
                  Question {index + 1} of {questions.length}
                </p>
                <p className="mt-1 text-sm font-bold">{question.prompt || "(empty prompt)"}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {question.options.map((option, optionIndex) => (
                    <li
                      key={option.id}
                      className="flex items-center gap-2 border-2 border-(--neo-ink) px-2 py-1 text-sm font-bold"
                    >
                      <span className="font-bold text-sm">{optionLetter(optionIndex)}</span>
                      {option.text || "(empty option)"}
                      {option.id === question.correctOptionId && (
                        <Check aria-label="Correct answer" className="ml-auto size-3 text-(--neo-ink)" />
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </Card>
      </Dialog>
    </div>
  );
}
