import { describe, expect, it } from "vitest";
import { NodeKind, parseDiagram } from "@/model/diagram";
import { represent, viewOf } from "@/model/views";

const definition = {
  title: "Shared deployment range",
  domains: [
    { id: "shared", title: "Shared", category: "DOMAIN_CATEGORY_CORE", expanded: true },
    { id: "app", title: "Application", category: "DOMAIN_CATEGORY_CORE" },
  ],
  nodes: [
    { id: "cluster", title: "Cluster", kind: "NODE_KIND_ZONE", tier: 1 },
    {
      id: "shared-root",
      title: "Shared",
      kind: "NODE_KIND_GROUP",
      parent: "cluster",
      domain: "shared",
    },
    {
      id: "controller",
      title: "Controller",
      kind: "NODE_KIND_SERVICE",
      parent: "shared-root",
      subtitle: "release: controller",
    },
    { id: "nested", title: "Nested", kind: "NODE_KIND_LAYER", parent: "shared-root" },
    { id: "crds", title: "CRDs", kind: "NODE_KIND_ARTIFACT", parent: "nested" },
    { id: "unused", title: "Unused", kind: "NODE_KIND_SERVICE", parent: "nested" },
    { id: "app-root", title: "App", kind: "NODE_KIND_GROUP", parent: "cluster", domain: "app" },
    { id: "frontend", title: "Frontend", kind: "NODE_KIND_SERVICE", parent: "app-root" },
    { id: "backend", title: "Backend", kind: "NODE_KIND_SERVICE", parent: "app-root" },
  ],
  edges: [
    { source: "frontend", target: "controller", kind: "EDGE_KIND_CONFIG" },
    { source: "controller", target: "crds", kind: "EDGE_KIND_CONFIG" },
    { source: "frontend", target: "backend", kind: "EDGE_KIND_CALL" },
  ],
};
const source = parseDiagram({ "diagram.json": JSON.stringify(definition) });

describe("expanded domain ranges", () => {
  it("encloses concrete members in a classified overview frame and keeps other domains collapsed", () => {
    const view = viewOf(source, "");
    const { model } = view;
    expect(model.nodes.get("shared")).toMatchObject({
      kind: NodeKind.GROUP,
      parent: "overview/core",
    });
    expect(model.nodes.get("app")?.kind).toBe(NodeKind.SERVICE);
    expect(model.children.get("shared")?.map((node) => node.id)).toEqual([
      "controller",
      "crds",
      "unused",
    ]);
    expect(represent(view, "controller")).toBe("controller");
    expect(represent(view, "frontend")).toBe("app");
  });

  it("shows only adjacent range members in another domain's native deployment frames", () => {
    const { model } = viewOf(source, "app");
    expect(model.nodes.has("shared")).toBe(false);
    expect(model.nodes.get("controller")?.parent).toBe("shared-root");
    expect([...model.edges.keys()]).toEqual(["frontend->controller", "frontend->backend"]);
  });
});
