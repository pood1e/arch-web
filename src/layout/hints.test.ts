import { describe, expect, it } from "vitest";
import { layoutHints } from "@/layout/hints";
import { parseDiagram } from "@/model/diagram";
import { viewOf } from "@/model/views";

const definition = {
  title: "t",
  domains: [
    { id: "a", title: "领域 A", category: "DOMAIN_CATEGORY_CORE" },
    { id: "b", title: "领域 B", category: "DOMAIN_CATEGORY_CORE" },
    { id: "c", title: "领域 C", category: "DOMAIN_CATEGORY_OPTIONAL" },
  ],
  nodes: [
    { id: "user", kind: "NODE_KIND_EXTERNAL", title: "用户" },
    { id: "cluster", kind: "NODE_KIND_ZONE", title: "集群", tier: 1 },
    { id: "ns-a", parent: "cluster", kind: "NODE_KIND_LAYER", title: "a", domain: "a" },
    { id: "api", parent: "ns-a", kind: "NODE_KIND_SERVICE", title: "api" },
    { id: "worker", parent: "ns-a", kind: "NODE_KIND_SERVICE", title: "worker" },
    { id: "callee-cluster", kind: "NODE_KIND_ZONE", title: "Callee cluster", tier: 1 },
    { id: "ns-b", parent: "callee-cluster", kind: "NODE_KIND_LAYER", title: "b", domain: "b" },
    { id: "db", parent: "ns-b", kind: "NODE_KIND_STORE", title: "db" },
    { id: "bus", parent: "ns-b", kind: "NODE_KIND_QUEUE", title: "bus" },
    { id: "caller-cluster", kind: "NODE_KIND_ZONE", title: "Caller cluster", tier: 1 },
    { id: "ns-c", parent: "caller-cluster", kind: "NODE_KIND_LAYER", title: "c", domain: "c" },
    { id: "peer", parent: "ns-c", kind: "NODE_KIND_SERVICE", title: "peer" },
    { id: "device", kind: "NODE_KIND_EXTERNAL", title: "设备", tier: 3 },
  ],
  edges: [
    { source: "user", target: "api", kind: "EDGE_KIND_CALL" },
    { source: "api", target: "db", kind: "EDGE_KIND_DATA" },
    { source: "worker", target: "db", kind: "EDGE_KIND_DATA" },
    { source: "worker", target: "bus", kind: "EDGE_KIND_EVENT" },
    { source: "peer", target: "api", kind: "EDGE_KIND_CALL" },
    { source: "worker", target: "peer", kind: "EDGE_KIND_CALL" },
    { source: "worker", target: "device", kind: "EDGE_KIND_CALL" },
  ],
};
const source = parseDiagram({ "diagram.json": JSON.stringify(definition) });

describe("layoutHints", () => {
  it("weights merged connections by directed call and data edges only", () => {
    const { callWeights } = layoutHints(viewOf(source, ""));
    expect(callWeights.get("a->b")).toBe(2);
    expect(callWeights.get("a->device")).toBe(1);
    expect(layoutHints(viewOf(source, "a")).callWeights.get("worker->b:EVENT")).toBe(0);
  });

  it("partitions overview groups by their tiers", () => {
    const { partitions } = layoutHints(viewOf(source, ""));
    expect(Object.fromEntries(partitions)).toEqual({
      "overview/external-north": 0,
      "overview/core": 1,
      "overview/optional": 1,
      "overview/external-south": 3,
    });
  });

  it("places callers before and callees after the focused domain", () => {
    const { partitions } = layoutHints(viewOf(source, "a"));
    const order = (id: string) => partitions.get(id) ?? Number.NaN;
    expect(order("user")).toBeLessThan(order("cluster"));
    expect(order("caller-cluster")).toBeLessThan(order("cluster"));
    expect(order("callee-cluster")).toBeGreaterThan(order("cluster"));
    expect(order("device")).toBeGreaterThan(order("cluster"));
  });
});
