import { describe, expect, it } from "vitest";
import { focusHighlight, matchesQuery } from "@/graph/highlight";
import { parseDiagram } from "@/model/diagram";
import { viewOf } from "@/model/views";

const source = parseDiagram({
  "diagram.json": JSON.stringify({
    title: "t",
    repositories: [{ id: "repo" }],
    domains: [
      { id: "a", title: "领域 A", category: "DOMAIN_CATEGORY_CORE" },
      { id: "b", title: "领域 B", category: "DOMAIN_CATEGORY_CORE" },
    ],
    nodes: [
      { id: "api", kind: "NODE_KIND_SERVICE", title: "api", repository: "repo", domain: "a" },
      { id: "db", kind: "NODE_KIND_STORE", title: "PostgreSQL", domain: "b", tags: ["ACID"] },
      { id: "cache", kind: "NODE_KIND_STORE", title: "Valkey", domain: "b" },
    ],
    edges: [
      { source: "api", target: "db", kind: "EDGE_KIND_DATA" },
      { source: "api", target: "cache", kind: "EDGE_KIND_DATA" },
    ],
    notes: [{ title: "n", nodes: ["db"] }],
    flows: [
      {
        id: "read",
        title: "读取路径",
        steps: [
          { title: "查缓存", nodes: ["api", "cache"], edges: ["api->cache"] },
          { title: "回源查库", nodes: ["api", "db"], edges: ["api->db"] },
        ],
      },
    ],
  }),
});

describe("focusHighlight in views", () => {
  it("projects notes and repositories onto domain boxes", () => {
    const overview = viewOf(source, "");
    expect(focusHighlight(overview, { type: "note", id: "0" })?.nodes).toEqual(new Set(["b"]));
    expect(focusHighlight(overview, { type: "repository", id: "repo" })?.nodes).toEqual(
      new Set(["a"]),
    );
  });

  it("highlights the merged edge of a raw edge", () => {
    const view = viewOf(source, "a");
    expect(focusHighlight(view, { type: "edge", id: "api->cache" })?.edges).toEqual(
      new Set(["api->b:DATA"]),
    );
  });

  it("computes flow step highlights, trails and step badges", () => {
    const view = viewOf(source, "a");
    const step2 = focusHighlight(view, { type: "flow", id: "read", step: 1 });
    expect(step2?.nodes).toEqual(new Set(["api", "b"]));
    expect(step2?.trailNodes).toEqual(new Set(["api", "b"]));
    expect(step2?.stepBadges?.get("api")).toEqual([2]);

    const all = focusHighlight(view, { type: "flow", id: "read", step: -1 });
    expect(all?.stepBadges?.get("api")).toEqual([1, 2]);
  });
});

describe("matchesQuery", () => {
  it("matches domain boxes by component titles and tags", () => {
    const overview = viewOf(source, "");
    expect(matchesQuery(overview, "b", "valkey")).toBe(true);
    expect(matchesQuery(overview, "b", "acid")).toBe(true);
    expect(matchesQuery(overview, "a", "valkey")).toBe(false);
  });
});
