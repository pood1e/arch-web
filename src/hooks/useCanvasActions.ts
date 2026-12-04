import { getNodesBounds, useReactFlow } from "@xyflow/react";
import { type RefObject, useCallback, useState } from "react";
import type { Elements } from "@/graph/elements";
import type { Geometry } from "@/layout/geometry";
import { downloadInteractiveHtml } from "@/lib/exportHtml";
import { downloadDiagram } from "@/lib/exportImage";
import { downloadSvg } from "@/lib/exportSvg";
import { isContainer } from "@/model/diagram";
import type { DiagramView } from "@/model/views";

const FIT_PADDING = 0.08;
const MIN_FIT_ALL_ZOOM = 0.42;
const MIN_READABLE_ZOOM = 0.56;

/** 画布视口操作：首屏居中完整适配、缩放、节点聚焦与 PNG/SVG/HTML 导出。 */
export function useCanvasActions(
  view: DiagramView,
  geometry: Geometry | null,
  elements: Elements | null,
  canvasRef: RefObject<HTMLDivElement | null>,
  options: { theme: "light" | "dark"; showEdgeLabels: boolean },
) {
  const { model } = view;
  const flow = useReactFlow();
  const [exportError, setExportError] = useState("");

  /**
   * 优先将整张图优雅完整地展示在视口居中位置；
   * 超大图缩放到低于可读下限时，保证清晰可读缩放比并从顶部安全区对齐浏览。
   */
  const showInitialView = useCallback(() => {
    const canvas = canvasRef.current?.getBoundingClientRect();
    if (!canvas || !elements?.nodes.length) return;
    const bounds = getNodesBounds(elements.nodes);
    if (!bounds.width || !bounds.height) return;

    const topPad = view.source.domains.size > 0 ? 72 : 48;
    const padX = Math.min(64, canvas.width * 0.05);
    const padBottom = 64;
    const fitW = (canvas.width - padX * 2) / bounds.width;
    const fitH = (canvas.height - topPad - padBottom) / bounds.height;
    const fitBoth = Math.min(1, fitW, fitH);

    if (fitBoth >= MIN_FIT_ALL_ZOOM) {
      void flow.setViewport({
        x: (canvas.width - bounds.width * fitBoth) / 2 - bounds.x * fitBoth,
        y:
          topPad +
          (canvas.height - topPad - padBottom - bounds.height * fitBoth) / 2 -
          bounds.y * fitBoth,
        zoom: fitBoth,
      });
      return;
    }

    const zoom = Math.min(0.85, Math.max(MIN_READABLE_ZOOM, fitW));
    const fitsWidth = bounds.width * zoom <= canvas.width - padX * 2;
    const fitsHeight = bounds.height * zoom <= canvas.height - topPad - padBottom;
    void flow.setViewport({
      x: fitsWidth
        ? (canvas.width - bounds.width * zoom) / 2 - bounds.x * zoom
        : padX - bounds.x * zoom,
      y: fitsHeight
        ? topPad + (canvas.height - topPad - padBottom - bounds.height * zoom) / 2 - bounds.y * zoom
        : topPad - bounds.y * zoom,
      zoom,
    });
  }, [canvasRef, elements, flow, view.source.domains.size]);

  const fitAll = useCallback(
    () => void flow.fitView({ padding: FIT_PADDING, duration: 320 }),
    [flow],
  );

  const zoomIn = useCallback(() => void flow.zoomIn({ duration: 200 }), [flow]);
  const zoomOut = useCallback(() => void flow.zoomOut({ duration: 200 }), [flow]);
  const resetZoom = useCallback(() => void flow.zoomTo(1, { duration: 220 }), [flow]);

  const reveal = useCallback(
    (id: string) => {
      const box = geometry?.boxes.get(id);
      const node = model.nodes.get(id);
      if (!box || !node) return;
      if (isContainer(node)) {
        void flow.fitView({ nodes: [{ id }], padding: 0.12, duration: 360 });
      } else {
        void flow.setCenter(box.x + box.width / 2, box.y + box.height / 2, {
          zoom: Math.max(flow.getZoom(), 0.92),
          duration: 360,
        });
      }
    },
    [flow, geometry, model.nodes],
  );

  const revealAll = useCallback(
    (ids: string[]) => {
      const existing = ids.filter((id) => model.nodes.has(id));
      if (existing.length) {
        void flow.fitView({
          nodes: existing.map((id) => ({ id })),
          padding: 0.16,
          maxZoom: 1.05,
          duration: 360,
        });
      }
    },
    [flow, model.nodes],
  );

  const slug = () =>
    (view.scope ? `${view.source.title}-${view.scope}` : view.source.title || "diagram")
      .trim()
      .replace(/[\s/\\:?*"<>|]+/g, "-");

  const exportPng = () => {
    if (!canvasRef.current || !elements) return;
    setExportError("");
    downloadDiagram(canvasRef.current, getNodesBounds(elements.nodes), slug()).catch(
      (cause: unknown) => setExportError(cause instanceof Error ? cause.message : "PNG 导出失败"),
    );
  };

  const exportSvg = () => {
    if (!geometry) return;
    setExportError("");
    try {
      downloadSvg(view, geometry, {
        name: slug(),
        theme: options.theme,
        showEdgeLabels: options.showEdgeLabels,
      });
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "SVG 导出失败");
    }
  };

  const exportHtml = () => {
    if (!geometry) return;
    setExportError("");
    try {
      downloadInteractiveHtml(view, geometry, {
        name: slug(),
        theme: options.theme,
        showEdgeLabels: options.showEdgeLabels,
      });
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "HTML 导出失败");
    }
  };

  return {
    showInitialView,
    fitAll,
    zoomIn,
    zoomOut,
    resetZoom,
    reveal,
    revealAll,
    exportPng,
    exportSvg,
    exportHtml,
    exportError,
  };
}
