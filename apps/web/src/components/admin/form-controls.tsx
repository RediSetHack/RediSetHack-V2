"use client";

import type { ReactNode } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Button, Card, Alert } from "@/components/neo";
import { AdminPageTitle } from "@/components/admin/admin-access";

/**
 * One labeled admin form field: label, the control, then its
 * inline validation message.
 */
export function FormField({
  id,
  label,
  required,
  error,
  children,
  hint,
}: Readonly<{
  id: string;
  label: string;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  children: ReactNode;
}>) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-bold" htmlFor={id}>
        {label}
        {required && " *"}
      </label>
      {children}
      {hint}
      {error && (
        <p role="alert" id={`${id}-error`} className="text-sm font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The card every New/Edit page wraps its fields in. `entityName` publishes
 * the edited item's name, so the shell's breadcrumb can read
 * `ADMIN › Quests › Edit "Intro Quiz"`.
 */
export function FormShell({
  title,
  entityName,
  children,
}: Readonly<{ title: string; entityName?: string; children: ReactNode }>) {
  return (
    <Card className="p-4 sm:p-6">
      <h1 className="mb-5 text-2xl">{title}</h1>
      {entityName ? <AdminPageTitle title={entityName} /> : null}
      {children}
    </Card>
  );
}

export function FormActions({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="flex flex-wrap justify-end gap-3 border-t-2 border-(--neo-ink) pt-4">{children}</div>;
}

/** Alert for a whole-form failure (unattributable API message). */
export function FormErrorAlert({ message }: Readonly<{ message: string }>) {
  return (
    <Alert className="flex items-start gap-2">
      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--neo-ink)" />
      <p className="text-sm font-bold text-(--neo-ink)">{message}</p>
    </Alert>
  );
}

/** Edit-page load states: loading, missing resource, request failure. */
export function EditLoadState({
  loading,
  notFound,
  error,
  resource,
  onRetry,
}: Readonly<{
  loading?: boolean;
  notFound?: boolean;
  error?: boolean;
  resource: string;
  onRetry?: () => void;
}>) {
  if (loading) return <output>Loading…</output>;
  if (notFound) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <ShieldAlert aria-hidden="true" className="size-8 text-(--neo-muted)" />
          <p className="font-bold text-sm leading-relaxed text-(--neo-ink)">{resource} not found</p>
          <a href=".." className="neo-button neo-press neo-ghost">
            back to list
          </a>
        </div>
      </Card>
    );
  }
  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 border-2 border-(--neo-ink) bg-(--neo-surface) p-4 rounded-(--neo-radius-md)"
      >
        <p className="flex items-center gap-2 font-semibold text-lg leading-snug text-(--neo-ink)">
          <AlertTriangle aria-hidden="true" className="size-5 shrink-0 text-(--neo-ink)" />
          This {resource.toLowerCase()} could not be loaded. Try again.
        </p>
        {onRetry && (
          <Button variant="primary" type="button" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }
  return null;
}

/** ADR-0005: deleting content may archive it instead, so the copy never says "cascade". */
const DELETE_COPY =
  "If learners have progress, Results or XP on this content it will be archived and hidden from learners; otherwise it is deleted.";

/** The body of every admin delete confirmation. */
export function DeleteMessage({ name, cascadeWarning }: Readonly<{ name: string; cascadeWarning?: string }>) {
  return (
    <>
      <p>{`Delete ${name}? This cannot be undone.`}</p>
      {cascadeWarning && <p className="mt-2">{cascadeWarning}</p>}
      <p className="mt-2 text-sm text-(--neo-muted)">{DELETE_COPY}</p>
    </>
  );
}
