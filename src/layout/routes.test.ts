import { describe, expect, it } from "vitest";
import { layoutHints } from "@/layout/hints";
import { layoutDiagram } from "@/layout/layout";
import { labelPosition, roundedOrthogonalPath, simplifyPoints } from "@/layout/routes";
import { LayoutDirection, parseDiagram } from "@/model/diagram";
import { viewOf } from "@/model/views";

describe("orthogonal path helpers", () => {
  it("removes redundant collinear points and rounds corners", () => {
    const simplified = simplifyPoints([
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
    ]);
    expect(simplified).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
    ]);
    const d = roundedOrthogonalPath(simplified, 10);
    expect(d).toContain("Q 100 0");
    expect(labelPosition(simplified)).toEqual({ x: 50, y: 0 });
  });
});

describe("layoutDiagram", () => {
  const model = parseDiagram({
    "diagram.json": JSON.stringify({
      title: "流水线",
      direction: "LAYOUT_DIRECTION_LEFT_RIGHT",
      nodes: [
        { id: "in", kind: "NODE_KIND_EXTERNAL", title: "输入" },
        { id: "zone", kind: "NODE_KIND_ZONE", title: "计算区" },
        { id: "s1", parent: "zone", kind: "NODE_KIND_STEP", title: "阶段一" },
        { id: "s2", parent: "zone", kind: "NODE_KIND_STEP", title: "阶段二" },
      ],
      edges: [
        { source: "in", target: "s1", label: "进入" },
        { source: "s1", target: "s2", label: "流转" },
      ],
    }),
  });

  it("computes horizontal left-to-right orthogonal layout with global edge routes", async () => {
    const view = viewOf(model, "");
    const geometry = await layoutDiagram(view, layoutHints(view), LayoutDirection.LEFT_RIGHT);
    const inBox = geometry.boxes.get("in");
    const s1Box = geometry.boxes.get("s1");
    const s2Box = geometry.boxes.get("s2");
    expect(inBox).toBeDefined();
    expect(s1Box).toBeDefined();
    expect(s2Box).toBeDefined();
    if (!inBox || !s1Box || !s2Box) return;
    expect(inBox.x).toBeLessThan(s1Box.x);
    expect(s1Box.x).toBeLessThan(s2Box.x);

    const route = geometry.routes.get("s1->s2");
    expect(route).toBeDefined();
    if (!route) return;
    expect(route.points.length).toBeGreaterThanOrEqual(2);
    // 起点横坐标必须落在实际 s1 右边缘（已加上 zone 全局偏移）
    expect(Math.abs(route.points[0].x - (s1Box.x + s1Box.width))).toBeLessThan(2);
  });
});
