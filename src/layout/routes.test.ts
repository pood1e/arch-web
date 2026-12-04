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

  it("stacks multi-tier core domains strictly by tier and keeps same-tier peers side by side", async () => {
    const layered = parseDiagram({
      "diagram.json": JSON.stringify({
        title: "分层平台",
        domains: [
          { id: "access", title: "接入层", category: "DOMAIN_CATEGORY_CORE", expanded: true },
          { id: "ctrl", title: "控制面", category: "DOMAIN_CATEGORY_CORE", expanded: true },
          { id: "obs", title: "观测面", category: "DOMAIN_CATEGORY_CORE", expanded: true },
          { id: "infra", title: "硬件底座", category: "DOMAIN_CATEGORY_CORE", expanded: true },
        ],
        nodes: [
          { id: "layer-access", kind: "NODE_KIND_LAYER", title: "接入", domain: "access", tier: 1 },
          { id: "gw", parent: "layer-access", kind: "NODE_KIND_SERVICE", title: "Gateway" },
          { id: "sso", parent: "layer-access", kind: "NODE_KIND_SERVICE", title: "SSO" },
          { id: "layer-ctrl", kind: "NODE_KIND_LAYER", title: "控制", domain: "ctrl", tier: 2 },
          { id: "op", parent: "layer-ctrl", kind: "NODE_KIND_SERVICE", title: "Operator" },
          { id: "layer-obs", kind: "NODE_KIND_LAYER", title: "观测", domain: "obs", tier: 2 },
          { id: "prom", parent: "layer-obs", kind: "NODE_KIND_STORE", title: "Prometheus" },
          { id: "layer-infra", kind: "NODE_KIND_LAYER", title: "硬件", domain: "infra", tier: 3 },
          { id: "gpu", parent: "layer-infra", kind: "NODE_KIND_EXTERNAL", title: "GPU 节点" },
        ],
        edges: [
          { source: "gw", target: "op", kind: "EDGE_KIND_CALL" },
          { source: "op", target: "sso", kind: "EDGE_KIND_CALL" },
          { source: "prom", target: "op", kind: "EDGE_KIND_DATA" },
          { source: "op", target: "gpu", kind: "EDGE_KIND_CONFIG" },
          { source: "prom", target: "gpu", kind: "EDGE_KIND_DATA" },
        ],
      }),
    });

    const view = viewOf(layered, "");
    expect(view.model.nodes.has("overview/core")).toBe(false);
    const geometry = await layoutDiagram(view, layoutHints(view), LayoutDirection.TOP_DOWN);
    const access = geometry.boxes.get("access");
    const ctrl = geometry.boxes.get("ctrl");
    const obs = geometry.boxes.get("obs");
    const infra = geometry.boxes.get("infra");
    expect(access && ctrl && obs && infra).toBeTruthy();
    if (!access || !ctrl || !obs || !infra) return;
    expect(access.y + access.height).toBeLessThan(ctrl.y);
    expect(access.y + access.height).toBeLessThan(obs.y);
    expect(ctrl.y + ctrl.height).toBeLessThan(infra.y);
    expect(obs.y + obs.height).toBeLessThan(infra.y);
    // 同层并列容器在纵向上应保持同一水平带，而非堆叠为两行
    expect(ctrl.y).toBeLessThan(obs.y + obs.height);
    expect(obs.y).toBeLessThan(ctrl.y + ctrl.height);
    expect(geometry.routes.has("prom->op")).toBe(true);
  });
});
