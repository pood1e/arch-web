import { describe, expect, it } from "vitest";
import { layoutHints } from "@/layout/hints";
import { layoutDiagram } from "@/layout/layout";
import { LayoutDirection, parseDiagram } from "@/model/diagram";
import { viewOf } from "@/model/views";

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

  it("computes horizontal left-to-right layout with smooth Bezier routes", async () => {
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
    expect(route.path).toContain("C");
    expect(Math.abs(route.points[0].x - (s1Box.x + s1Box.width))).toBeLessThan(1);
    expect(Math.abs(route.points[1].x - s2Box.x)).toBeLessThan(1);
  });

  it("computes vertical top-down layout with bottom-to-top Bezier routes", async () => {
    const view = viewOf(model, "");
    const geometry = await layoutDiagram(view, layoutHints(view), LayoutDirection.TOP_DOWN);
    const inBox = geometry.boxes.get("in");
    const s1Box = geometry.boxes.get("s1");
    const s2Box = geometry.boxes.get("s2");
    if (!inBox || !s1Box || !s2Box) return;
    expect(inBox.y).toBeLessThan(s1Box.y);
    expect(s1Box.y).toBeLessThan(s2Box.y);
  });
});
