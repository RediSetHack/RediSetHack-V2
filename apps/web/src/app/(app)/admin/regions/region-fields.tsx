"use client";

import { Input, Textarea } from "@/components/neo";
import { FormField } from "@/components/admin/form-controls";
import { fieldText, nextSlug } from "@/lib/admin-helpers";

export type RegionValues = {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
};

export function regionInitial(region?: {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
}): RegionValues {
  return {
    id: region?.id ?? 0,
    name: region?.name ?? "",
    slug: region?.slug ?? "",
    description: region?.description ?? "",
    sortOrder: region?.sortOrder ?? 0,
  };
}

export function regionFields({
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
      <FormField id="region-name" label="Name" required error={errors.name}>
        <Input
          label={null}
          id="region-name"
          value={fieldText(values.name, "")}
          onChange={(event) => {
            set("name", event.target.value);
            set("slug", nextSlug(values, "name", event.target.value));
          }}
        />
      </FormField>
      <FormField
        id="region-slug"
        label="Slug"
        required
        error={errors.slug}
        hint={<span className="text-xs text-(--neo-muted)">Auto-filled from the name; lowercase-kebab, unique.</span>}
      >
        <Input
          label={null}
          id="region-slug"
          value={fieldText(values.slug, "")}
          onChange={(event) => set("slug", event.target.value)}
        />
      </FormField>
      <FormField id="region-description" label="Description" error={errors.description}>
        <Textarea
          label={null}
          id="region-description"
          value={fieldText(values.description, "")}
          onChange={(event) => set("description", event.target.value)}
        />
      </FormField>
      <FormField id="region-sort" label="Sort order" error={errors.sortOrder}>
        <Input
          label={null}
          id="region-sort"
          type="number"
          value={Number(values.sortOrder ?? 0)}
          onChange={(event) => set("sortOrder", Number(event.target.value))}
        />
      </FormField>
    </div>
  );
}

export function regionInput(values: Record<string, unknown>) {
  return {
    name: fieldText(values.name, "").trim(),
    slug: fieldText(values.slug, "").trim(),
    description: fieldText(values.description, "").trim() || undefined,
    sortOrder: Number(values.sortOrder ?? 0),
  };
}
