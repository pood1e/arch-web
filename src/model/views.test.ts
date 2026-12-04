import { describe, expect, it } from "vitest";
import { EdgeKind, parseDiagram } from "@/model/diagram";
import { represent, scopeOf, viewOf } from "@/model/views";

const definition = {
  title: "t",
  domains: [
    { id: "a", title: "领域 A", category: "DOMAIN_CATEGORY_CORE" },
    { id: "b", title: "领域 B", category: "DOMAIN_CATEGORY_CORE" },
  ],
  nodes: [
    { id: "user", kind: "NODE_KIND_EXTERNAL", title: "用户" },
    { id: "cluster", kind: "NODE_KIND_ZONE", title: "集群", tier: 1 },
    { id: "ns-a", parent: "cluster", kind: "NODE_KIND_LAYER", title: "a", domain: "a" },
    { id: "api", parent: "ns-a", kind: "NODE_KIND_SERVICE", title: "api" },
    { id: "worker", parent: "ns-a", kind: "NODE_KIND_SERVICE", title: "worker" },
    { id: "ns-b", parent: "cluster", kind: "NODE_KIND_LAYER", title: "b", domain: "b" },
    { id: "db", parent: "ns-b", kind: "NODE_KIND_STORE", title: "db" },
    { id: "queue", parent: "ns-b", kind: "NODE_KIND_QUEUE", title: "queue" },
    { id: "device", kind: "NODE_KIND_EXTERNAL", title: "设备", tier: 2 },
  ],
  edges: [
    { source: "user", target: "api", kind: "EDGE_KIND_CALL", label: "HTTPS" },
    { source: "api", target: "worker", kind: "EDGE_KIND_CALL" },
    { source: "api", target: "db", kind: "EDGE_KIND_DATA", label: "SQL" },
    { source: "worker", target: "db", kind: "EDGE_KIND_DATA" },
    { source: "worker", target: "queue", kind: "EDGE_KIND_EVENT" },
    { source: "worker", target: "device", kind: "EDGE_KIND_CALL" },
  ],
};
const source = parseDiagram({ "diagram.json": JSON.stringify(definition) });

describe("domain overview", () => {
  const view = viewOf(source, "");

  it("collapses every domain into a box and keeps externals", () => {
    expect([...view.model.nodes.keys()]).toEqual([
      "overview/external-north",
      "overview/core",
      "overview/external-south",
      "user",
      "a",
      "b",
      "device",
    ]);
    expect(view.model.nodes.get("a")).toMatchObject({ title: "领域 A", parent: "overview/core" });
    expect(view.model.nodes.get("overview/core")).toMatchObject({ title: "核心领域", tier: 1 });
  });

  it("merges connections per domain pair with the strongest kind", () => {
    expect([...view.model.edges.keys()]).toEqual(["user->a", "a->b", "a->device"]);
    expect(view.model.edges.get("a->b")).toMatchObject({
      kind: EdgeKind.DATA,
      label: "db · queue",
    });
    expect(view.bundles.get("a->b")).toEqual(["api->db", "worker->db", "worker->queue"]);
  });
});

describe("domain view", () => {
  const view = viewOf(source, "a");

  it("expands the domain with its containers and collapses neighbours", () => {
    expect([...view.model.nodes.keys()]).toEqual([
      "user",
      "cluster",
      "ns-a",
      "api",
      "worker",
      "ns-b",
      "b",
      "device",
    ]);
    expect(represent(view, "queue")).toBe("b");
    expect(represent(view, "worker")).toBe("worker");
  });

  it("keeps raw edges and merges same-kind edges into a neighbour box", () => {
    expect([...view.model.edges.keys()]).toEqual([
      "user->api",
      "api->worker",
      "api->b:DATA",
      "worker->b:DATA",
      "worker->b:EVENT",
      "worker->device",
    ]);
    expect(view.model.edges.get("api->b:DATA")?.label).toBe("SQL");
  });
});

describe("scopeOf", () => {
  it.each([
    ["db", "b"],
    ["ns-a", "a"],
    ["b", "b"],
    ["user", ""],
    ["cluster", ""],
  ])("places %s in %j", (id, scope) => {
    expect(scopeOf(source, id)).toBe(scope);
  });
});
