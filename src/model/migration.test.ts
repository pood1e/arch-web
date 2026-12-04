import { describe, expect, it } from "vitest";
import { parseDiagram } from "@/model/diagram";
import { parseMigration, stepOf } from "@/model/migration";

const baseline = parseDiagram({
  "diagram.json": JSON.stringify({
    title: "现状",
    nodes: [
      { id: "legacy", kind: "NODE_KIND_SERVICE", title: "旧服务" },
      { id: "shared", kind: "NODE_KIND_STORE", title: "共享库" },
      { id: "preserved", kind: "NODE_KIND_SERVICE", title: "保留服务" },
    ],
  }),
});
const target = parseDiagram({
  "diagram.json": JSON.stringify({
    title: "目标",
    nodes: [
      { id: "shared", kind: "NODE_KIND_STORE", title: "共享库", change: "CHANGE_REWORKED" },
      { id: "new", kind: "NODE_KIND_SERVICE", title: "新服务", change: "CHANGE_ADDED" },
      { id: "preserved", kind: "NODE_KIND_SERVICE", title: "保留服务" },
      { id: "group", kind: "NODE_KIND_GROUP", title: "新组" },
      {
        id: "child",
        parent: "group",
        kind: "NODE_KIND_SERVICE",
        title: "子服务",
        change: "CHANGE_ADDED",
      },
    ],
  }),
});
const phases = [
  {
    title: "替换",
    description: "交付新组件",
    nodes: ["shared", "new"],
    retires: ["legacy"],
    exitCriteria: "旧组件下线",
  },
  {
    title: "扩展",
    description: "交付容器中的组件",
    nodes: ["group"],
    exitCriteria: "新能力就绪",
  },
];

const diagrams = new Map([
  ["before", baseline],
  ["after", target],
]);

function parse(patch: Record<string, unknown> = {}) {
  const json = JSON.stringify({
    title: "路线",
    phases,
    baseline: "before",
    target: "after",
    ...patch,
  });
  return parseMigration(json, (id) => diagrams.get(id));
}

describe("parseMigration", () => {
  it("indexes delivery and retirement across both diagrams", () => {
    const model = parse();
    expect([model.baselineId, model.targetId]).toEqual(["before", "after"]);
    expect([...model.delivered]).toEqual([
      ["shared", 0],
      ["new", 0],
      ["child", 1],
    ]);
    expect([...model.retired]).toEqual([["legacy", 0]]);
    expect(stepOf(model, "baseline", "legacy")?.action).toBe("下线");
    expect(stepOf(model, "target", "new")?.action).toBe("新增");
    expect(stepOf(model, "target", "preserved")).toBeUndefined();
  });

  it("rejects missing retirement or unchanged delivery", () => {
    expect(() => parse({ phases: [{ ...phases[0], retires: [] }, phases[1]] })).toThrow(
      "起点节点 legacy 未排入下线阶段",
    );
    expect(() =>
      parse({ phases: [{ ...phases[0], nodes: ["shared", "new", "preserved"] }, phases[1]] }),
    ).toThrow("交付未改动的节点 preserved");
  });
});
