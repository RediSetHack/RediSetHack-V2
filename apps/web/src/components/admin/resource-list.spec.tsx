import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ResourceList } from "./resource-list";

vi.mock("@/components/admin/use-catalog", () => ({
  API_URL: "http://api.test",
  useToken: () => ({ token: "t", settled: true }),
}));
vi.mock("@/components/admin/admin-access", () => ({ useAdminAccess: () => ({ report: () => false }) }));

const renderList = (rows: { id: number; name: string }[]) =>
  renderToStaticMarkup(
    <ResourceList
      title="regions"
      rows={rows}
      columns={[{ key: "name", header: "Name", render: (row) => row.name }]}
      searchPlaceholder="Search Regions…"
      haystack={(row) => row.name}
      newHref="/admin/regions/new"
      newLabel="new region"
      emptyMessage="No Regions yet — create the first one."
      deleteItem={async () => {}}
      deleteName={(row) => row.name}
    />,
  );

describe("ResourceList", () => {
  it("shows ten rows per page and offers the next page", () => {
    const html = renderList(Array.from({ length: 11 }, (_, id) => ({ id, name: `Region ${id}` })));
    expect(html).toContain("Page 1 of 2");
    expect(html).toContain("Delete Region 9");
    expect(html).not.toContain("Delete Region 10");
    expect(html).toContain("next");
  });
  it("shows the empty state with a NEW button when there are no rows", () => {
    const html = renderList([]);
    expect(html).toContain("No Regions yet — create the first one.");
    expect(html).toContain('href="/admin/regions/new"');
  });

  it("lists rows with EDIT and DELETE actions", () => {
    const html = renderList([{ id: 3, name: "Core" }]);
    expect(html).toContain('href="/admin/regions/3"');
    expect(html).toContain("Delete Core");
  });
});
