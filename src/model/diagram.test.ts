import { describe, expect, it } from "vitest";
import {
  DomainCategory,
  EdgeKind,
  LayoutDirection,
  parseDiagram,
  sourceUrl,
} from "@/model/diagram";

function parse(data: object) {
  return parseDiagram({ "diagram.json": JSON.stringify(data) });
}

describe("parseDiagram", () => {
  it("parses a minimal principle diagram with sensible defaults and $schema", () => {
    const model = parse({
      $schema: "../../schemas/diagram.schema.json",
      title: "最小原理图",
      nodes: [
        { id: "a", kind: "NODE_KIND_STEP", title: "输入" },
        { id: "b", kind: "NODE_KIND_STORE", title: "缓存" },
      ],
      edges: [{ source: "a", target: "b", label: "读取" }],
    });
    expect(model.title).toBe("最小原理图");
    expect(model.direction).toBe(LayoutDirection.TOP_DOWN);
    expect(model.edges.get("a->b")?.kind).toBe(EdgeKind.CALL);
  });

  it("supports multiple edges between the same nodes and explicit edge IDs", () => {
    const model = parse({
      title: "多边测试",
      nodes: [
        { id: "a", kind: "NODE_KIND_SERVICE", title: "A" },
        { id: "b", kind: "NODE_KIND_STORE", title: "B" },
      ],
      edges: [
        { source: "a", target: "b", kind: "EDGE_KIND_CALL", label: "控制" },
        { source: "a", target: "b", kind: "EDGE_KIND_DATA", label: "写入" },
        { id: "custom-edge", source: "b", target: "a", kind: "EDGE_KIND_FEEDBACK", label: "回执" },
      ],
    });
    expect([...model.edges.keys()]).toEqual(["a->b", "a->b#2", "custom-edge"]);
  });

  it("merges multi-file fragments and validates cross-fragment references", () => {
    const model = parseDiagram({
      "01-base.json": JSON.stringify({
        title: "拆分图",
        direction: "LAYOUT_DIRECTION_LEFT_RIGHT",
        domains: [{ id: "core", title: "核心" }],
        nodes: [{ id: "z", kind: "NODE_KIND_ZONE", title: "边界" }],
      }),
      "02-core.json": JSON.stringify({
        nodes: [
          { id: "a", parent: "z", kind: "NODE_KIND_SERVICE", title: "服务 A", domain: "core" },
          { id: "b", parent: "z", kind: "NODE_KIND_STORE", title: "存储 B", domain: "core" },
        ],
        edges: [{ source: "a", target: "b", kind: "EDGE_KIND_DATA", label: "读写" }],
        flows: [
          {
            id: "main",
            title: "主链路",
            steps: [{ title: "读写", nodes: ["a", "b"], edges: ["a->b"] }],
          },
        ],
      }),
    });
    expect(model.domains.get("core")?.category).toBe(DomainCategory.CORE);
    expect(model.flows).toHaveLength(1);
  });

  it("rejects duplicate singular fields across fragments", () => {
    expect(() =>
      parseDiagram({
        "a.json": JSON.stringify({ title: "一" }),
        "b.json": JSON.stringify({ title: "二" }),
      }),
    ).toThrow("标题在 a.json 与 b.json 中重复声明");
  });

  it("rejects unknown fields strictly", () => {
    expect(() => parse({ title: "t", unknownField: 1 })).toThrow("diagram.json");
  });

  it("rejects empty containers, leaf parents, cycles and bad edges", () => {
    expect(() =>
      parse({
        title: "t",
        nodes: [{ id: "z", kind: "NODE_KIND_ZONE", title: "空容器" }],
      }),
    ).toThrow("子节点与 kind 不一致");

    expect(() =>
      parse({
        title: "t",
        nodes: [
          { id: "a", kind: "NODE_KIND_ZONE", title: "A", parent: "b" },
          { id: "b", kind: "NODE_KIND_ZONE", title: "B", parent: "a" },
        ],
      }),
    ).toThrow("parent 存在环");

    expect(() =>
      parse({
        title: "t",
        nodes: [{ id: "a", kind: "NODE_KIND_SERVICE", title: "A" }],
        edges: [{ source: "a", target: "a" }],
      }),
    ).toThrow("首尾相同");
  });

  it("validates flows and step references", () => {
    expect(() =>
      parse({
        title: "t",
        nodes: [{ id: "a", kind: "NODE_KIND_SERVICE", title: "A" }],
        flows: [
          {
            id: "f1",
            title: "链路 1",
            steps: [{ title: "步骤 1", nodes: ["missing"], edges: ["a->missing"] }],
          },
        ],
      }),
    ).toThrow("未知节点 missing");
  });

  it("generates GitHub and GitLab source URLs", () => {
    expect(
      sourceUrl(
        {
          $typeName: "arch.v1.Repository",
          id: "r",
          url: "https://github.com/org/repo",
          branch: "main",
          summary: "",
        },
        "src/api",
      ),
    ).toBe("https://github.com/org/repo/tree/main/src/api");
    expect(
      sourceUrl(
        {
          $typeName: "arch.v1.Repository",
          id: "r",
          url: "https://gitlab.example.com/org/repo",
          branch: "main",
          summary: "",
        },
        "src/api",
      ),
    ).toBe("https://gitlab.example.com/org/repo/-/tree/main/src/api");
  });
});
