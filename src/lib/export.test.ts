import { describe, expect, it } from "vitest";
import { layoutHints } from "@/layout/hints";
import { layoutDiagram } from "@/layout/layout";
import { buildInteractiveHtml } from "@/lib/exportHtml";
import { buildSvgMarkup } from "@/lib/exportSvg";
import { parseDiagram } from "@/model/diagram";
import { viewOf } from "@/model/views";

describe("static SVG and HTML export", () => {
  const model = parseDiagram({
    "diagram.json": JSON.stringify({
      title: "缓存原理",
      subtitle: "读写分离与回源",
      direction: "LAYOUT_DIRECTION_LEFT_RIGHT",
      nodes: [
        { id: "client", kind: "NODE_KIND_EXTERNAL", title: "客户端", icon: "user" },
        { id: "cache", kind: "NODE_KIND_STORE", title: "Redis", icon: "redis", tags: ["<1ms"] },
        { id: "kv", kind: "NODE_KIND_STORE", title: "Mooncake", icon: "mooncake" },
      ],
      edges: [
        { source: "client", target: "cache", kind: "EDGE_KIND_DATA", label: "GET key" },
        { source: "cache", target: "kv", kind: "EDGE_KIND_DATA" },
      ],
      flows: [
        {
          id: "read",
          title: "缓存读取",
          steps: [{ title: "查缓存", nodes: ["client", "cache"], edges: ["client->cache"] }],
        },
      ],
    }),
  });

  it("generates standalone SVG and interactive self-contained HTML", async () => {
    const view = viewOf(model, "");
    const geometry = await layoutDiagram(view, layoutHints(view));
    const { svg, width, height } = buildSvgMarkup(view, geometry, {
      theme: "light",
      showEdgeLabels: true,
    });
    expect(width).toBeGreaterThan(200);
    expect(height).toBeGreaterThan(100);
    expect(svg).toContain("<svg");
    expect(svg).toContain("Redis");
    expect(svg).toContain("GET key");
    // 静态 SVG 导出应包含品牌路径、资产图片与语义图标
    expect(svg).toContain("<image ");
    expect(svg).toContain('viewBox="0 0 24 24"');

    const html = buildInteractiveHtml(view, geometry, { theme: "light", showEdgeLabels: true });
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("缓存原理");
    expect(html).toContain("缓存读取");
    expect(html).not.toContain("<script src=");
    expect(html).not.toContain('rel="stylesheet"');
  });
});
