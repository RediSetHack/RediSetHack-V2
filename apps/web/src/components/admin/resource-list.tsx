"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Plus, Trash2, Pencil, ChevronUp, ChevronDown } from "lucide-react";
import { useAdminToast } from "./admin-toast";
import { Button, ConfirmDialog, Card, Table, Input, Select } from "@/components/neo";
import { DeleteMessage } from "@/components/admin/form-controls";
import { API_URL, useToken } from "@/components/admin/use-catalog";
import { useAdminAccess } from "@/components/admin/admin-access";
import { ApiError } from "@/lib/api-client";

/** One column: `sortValue`/`render` receive the row; `value` also feeds search and sort. */
export type ListColumn<T> = Readonly<{
  key: string;
  header: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  className?: string;
}>;

export type ListFilter<T> = Readonly<{
  key: string;
  label: string;
  /** The dropdown's options (a Region/Zone/Stage cascade is built by the page). */
  options:
    | readonly { value: string; label: string }[]
    | ((selected: Readonly<Record<string, string>>) => readonly { value: string; label: string }[]);
  resetFilters?: readonly string[];
  /** `null` means the "All …" option is selected. */
  match: (row: T, value: string | null) => boolean;
}>;

export type ListSort = Readonly<{ key: string; direction: "asc" | "desc" }>;

/** Client-side sort, apply once at the data source so filters/search/pagination agree. */
export function compareRows<T>(rows: readonly T[], columns: readonly ListColumn<T>[], sort: ListSort | null): T[] {
  if (!sort) return [...rows];
  const column = columns.find((candidate) => candidate.key === sort.key);
  if (!column?.sortValue) return [...rows];
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = column.sortValue!(a);
    const right = column.sortValue!(b);
    if (left < right) return -1 * factor;
    if (left > right) return 1 * factor;
    return 0;
  });
}

/** `GET` renders `rowText`'s searchable haystack; the string is matched case-insensitively. */
export function searchRows<T>(rows: readonly T[], query: string, haystack: (row: T) => string): T[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...rows];
  return rows.filter((row) => haystack(row).toLowerCase().includes(needle));
}

export const PAGE_SIZE = 10;

export function ResourceList<T extends { id: number }>({
  title,
  rows,
  columns,
  searchPlaceholder,
  haystack,
  filters = [],
  newHref,
  newLabel,
  emptyMessage,
  loading,
  error,
  deleteItem,
  deleteName,
  onDeleted,
  cascadeWarning,
}: Readonly<{
  title: string;
  rows: readonly T[];
  columns: readonly ListColumn<T>[];
  searchPlaceholder: string;
  haystack: (row: T) => string;
  filters?: readonly ListFilter<T>[];
  newHref: string;
  newLabel: string;
  emptyMessage: string;
  loading?: boolean;
  error?: boolean;
  /** The resource's `DELETE` call — `(apiUrl, token, id) => Promise<void>`. */
  deleteItem: (apiUrl: string, token: string, id: number) => Promise<void>;
  /** The row's display name, used in the confirm dialog and toasts. */
  deleteName: (row: T) => string;
  onDeleted?: () => void;
  cascadeWarning?: string;
}>) {
  const toast = useAdminToast();
  const { token } = useToken();
  const { report } = useAdminAccess();
  const [query, setQuery] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<ListSort | null>(null);
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    let next = searchRows(rows, query, haystack);
    for (const filter of filters) {
      const value = filterValues[filter.key] ?? null;
      next = next.filter((row) => filter.match(row, value));
    }
    return compareRows(next, columns, sort);
  }, [rows, query, haystack, filters, filterValues, columns, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const toggleSort = (key: string) => {
    setSort((prev) => {
      if (prev?.key !== key) return { key, direction: "asc" };
      return prev.direction === "asc" ? { key, direction: "desc" } : null;
    });
    setPage(1);
  };

  const confirmDelete = async () => {
    if (!pending || !token) return;
    setBusy(true);
    try {
      await deleteItem(API_URL, token, pending.id);
      toast(`${deleteName(pending)} deleted.`);
      onDeleted?.();
    } catch (cause) {
      // A `403` means the session lost its admin rights: the shell swaps
      // itself for the ACCESS DENIED window.
      if (report(cause)) return;
      toast(cause instanceof ApiError ? cause.message : "Could not delete. Try again.", "error");
    } finally {
      setBusy(false);
      setPending(null);
    }
  };

  const sortIcon = (column: ListColumn<T>) => {
    if (sort?.key !== column.key) return null;
    return sort.direction === "asc" ? (
      <ChevronUp aria-hidden="true" className="size-3" />
    ) : (
      <ChevronDown aria-hidden="true" className="size-3" />
    );
  };

  let body: ReactNode;
  if (loading) {
    body = <output className="block py-8 text-center font-semibold text-xl text-(--neo-muted)">Loading…</output>;
  } else if (error) {
    body = (
      <p role="alert" className="py-8 text-center text-sm font-bold text-(--neo-ink)">
        Could not load {title.toLowerCase()}. Try again.
      </p>
    );
  } else if (pageRows.length === 0) {
    body = <p className="py-8 text-center">{rows.length === 0 ? emptyMessage : "No matches"}</p>;
  } else {
    body = (
      <Table className="[&_td:first-child]:min-w-36 text-sm tabular-nums [&_th]:whitespace-nowrap [&_td]:max-w-72 [&_td]:wrap-break-word [&_td]:px-3 [&_th]:px-3">
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column.key}>
                {column.sortValue ? (
                  <button
                    type="button"
                    onClick={() => toggleSort(column.key)}
                    className="inline-flex items-center gap-1"
                  >
                    {column.header}
                    {sortIcon(column)}
                  </button>
                ) : (
                  column.header
                )}
              </th>
            ))}
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map((row) => (
            <tr key={row.id} className="even:bg-(--neo-page) hover:bg-(--neo-yellow)/30">
              {columns.map((column) => (
                <td key={column.key} className={column.className}>
                  {column.render(row)}
                </td>
              ))}
              <td>
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <Link
                    href={`${newHref.replace(/\/new$/, "")}/${row.id}`}
                    className="neo-button neo-press neo-ghost min-h-9 px-2 py-1"
                  >
                    <Pencil aria-hidden="true" className="size-3" />
                    edit
                  </Link>
                  <Button
                    variant="danger"
                    type="button"
                    onClick={() => setPending(row)}
                    className="min-h-9 px-2 py-1"
                    aria-label={`Delete ${deleteName(row)}`}
                  >
                    <Trash2 aria-hidden="true" className="size-3" />
                    delete
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    );
  }

  return (
    <Card className="min-w-0 p-3 sm:p-5">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{title}</h1>
        <Link href={newHref} className="neo-button neo-press neo-primary text-sm">
          <Plus aria-hidden="true" className="size-3" />
          {newLabel}
        </Link>
      </header>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3 [&_.neo-field]:min-w-0 [&_.neo-field]:max-w-full">
          <div className="min-w-0 flex-auto">
            <Input
              label="Search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
            />
          </div>
          {filters.map((filter) => (
            <Select
              key={filter.key}
              label={filter.label}
              value={filterValues[filter.key] ?? ""}
              onChange={(event) => {
                setFilterValues((prev) => {
                  const next = { ...prev, [filter.key]: event.target.value };
                  filter.resetFilters?.forEach((key) => {
                    next[key] = "";
                  });
                  return next;
                });
                setPage(1);
              }}
              className="max-w-full"
            >
              <option value="">All</option>
              {(typeof filter.options === "function" ? filter.options(filterValues) : filter.options).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          ))}
        </div>

        {body}

        {filtered.length > PAGE_SIZE && (
          <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="ghost"
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              previous
            </Button>
            <output className="font-bold text-sm leading-relaxed">
              Page {currentPage} of {totalPages}
            </output>
            <Button
              variant="ghost"
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            >
              next
            </Button>
          </nav>
        )}
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title="delete"
        confirmLabel={busy ? "deleting…" : "delete"}
        cancelLabel="cancel"
        onConfirm={() => void confirmDelete()}
        message={pending ? <DeleteMessage name={deleteName(pending)} cascadeWarning={cascadeWarning} /> : ""}
      />
    </Card>
  );
}

export type { AdminInput } from "@/lib/api-client";
