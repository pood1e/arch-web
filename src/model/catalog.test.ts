import { describe, expect, it } from "vitest";
import { indexData } from "@/model/catalog";
import { DIAGRAMS, EXPLAINERS, MIGRATIONS, PAGES } from "@/model/data";
import { validateCatalog } from "@/model/validate";

describe("active ARCH_DATA catalog", () => {
  it("passes full catalog validation with zero errors", () => {
    const report = validateCatalog({
      diagrams: DIAGRAMS,
      explainers: EXPLAINERS,
      migrations: MIGRATIONS,
      pages: PAGES,
    });
    const errors = report.issues.filter((issue) => issue.level === "error");
    expect(errors).toEqual([]);
  });
});

describe("indexData", () => {
  const files = (paths: string[]) => Object.fromEntries(paths.map((path) => [path, "{}"]));
  const migration = (baseline: string, target: string) => JSON.stringify({ baseline, target });

  it("puts each migration between its endpoints and other pages after them", () => {
    const { diagrams, explainers, migrations, pages } = indexData(
      {
        fragments: files([
          "../d/flow/a.json",
          "../d/old/a.json",
          "../d/new/a.json",
          "../d/new/sub/b.json",
          "../d/how/explainer.json",
        ]),
        figures: files(["../d/how/step.mmd"]),
        migrations: { "../d/route.json": migration("old", "new") },
      },
      "../d/",
    );
    expect(pages.map((page) => page.id)).toEqual(["old", "route", "new", "flow", "how"]);
    expect(diagrams.map((diagram) => diagram.id)).toEqual(["old", "new", "flow"]);
    expect(Object.keys(diagrams[1].fragments)).toEqual(["../d/new/a.json", "../d/new/sub/b.json"]);
    expect(explainers).toEqual([
      { id: "how", manifests: { "../d/how/explainer.json": "{}" }, sources: { "step.mmd": "{}" } },
    ]);
    expect(migrations[0]).toMatchObject({ id: "route", baseline: "old", target: "new" });
  });

  it("rejects a migration named after a page directory", () => {
    expect(() =>
      indexData(
        {
          fragments: {},
          figures: files(["/d/plan/x.mmd"]),
          migrations: { "/d/plan.json": migration("", "") },
        },
        "/d/",
      ),
    ).toThrow("重名");
  });
});
