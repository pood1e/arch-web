import {
  Background,
  BackgroundVariant,
  type ColorMode,
  MiniMap,
  ReactFlow,
  useViewport,
} from "@xyflow/react";
import clsx from "clsx";
import { ArrowDownUp, ArrowLeftRight, Maximize, Minus, Plus, Spline, Tag } from "lucide-react";
import { EdgeLegend } from "@/components/EdgeLegend";
import { FlowEdge } from "@/components/FlowEdge";
import { FrameNode } from "@/components/FrameNode";
import { LeafNode } from "@/components/LeafNode";
import type { ArchFlowEdge, ArchFlowNode, Elements } from "@/graph/elements";
import type { Focus } from "@/graph/highlight";
import { type DiagramModel, LayoutDirection } from "@/model/diagram";

const NODE_TYPES = { frame: FrameNode, leaf: LeafNode };
const EDGE_TYPES = { flow: FlowEdge };

function CanvasDock({
  model,
  direction,
  showAllEdges,
  showEdgeLabels,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitAll,
  onToggleDirection,
  onToggleEdges,
  onToggleLabels,
}: {
  model: DiagramModel;
  direction: LayoutDirection;
  showAllEdges: boolean;
  showEdgeLabels: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitAll: () => void;
  onToggleDirection: () => void;
  onToggleEdges: () => void;
  onToggleLabels: () => void;
}) {
  const { zoom } = useViewport();
  const horizontal = direction === LayoutDirection.LEFT_RIGHT;

  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-end justify-between gap-2">
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-border/90 bg-card/92 p-1 text-[11.5px] shadow-sm backdrop-blur">
        <DockButton label="缩小" onClick={onZoomOut}>
          <Minus className="size-3.5" />
        </DockButton>
        <button
          type="button"
          title="重置为 100%"
          onClick={onResetZoom}
          className="h-7 min-w-11 rounded-lg px-1.5 font-medium text-[11px] text-muted-foreground tabular-nums hover:bg-muted hover:text-foreground"
        >
          {Math.round(zoom * 100)}%
        </button>
        <DockButton label="放大" onClick={onZoomIn}>
          <Plus className="size-3.5" />
        </DockButton>
        <span className="mx-1 h-4 w-px bg-border" />
        <DockButton label="适应画布" onClick={onFitAll}>
          <Maximize className="size-3.5" />
        </DockButton>
        <DockButton
          label={horizontal ? "切换为自上而下布局" : "切换为自左向右布局"}
          onClick={onToggleDirection}
        >
          {horizontal ? (
            <ArrowDownUp className="size-3.5" />
          ) : (
            <ArrowLeftRight className="size-3.5" />
          )}
        </DockButton>
        <DockButton
          label={showEdgeLabels ? "隐藏连线标签" : "显示连线标签"}
          active={showEdgeLabels}
          onClick={onToggleLabels}
        >
          <Tag className="size-3.5" />
        </DockButton>
        <DockButton
          label={showAllEdges ? "仅显示聚焦连线" : "显示全部连线"}
          active={showAllEdges}
          onClick={onToggleEdges}
        >
          <Spline className="size-3.5" />
        </DockButton>
      </div>
      <div className="pointer-events-auto max-md:hidden">
        <EdgeLegend model={model} />
      </div>
    </div>
  );
}

function DockButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={clsx(
        "grid size-7 place-items-center rounded-lg transition-colors",
        active
          ? "bg-accent text-accent-foreground"
          : "text-foreground/80 hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function DiagramCanvas({
  model,
  elements,
  colorMode,
  direction,
  showAllEdges,
  showEdgeLabels,
  onInit,
  onSelect,
  onOpen,
  onHover,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitAll,
  onToggleDirection,
  onToggleEdges,
  onToggleLabels,
}: {
  model: DiagramModel;
  elements: Elements;
  colorMode: ColorMode;
  direction: LayoutDirection;
  showAllEdges: boolean;
  showEdgeLabels: boolean;
  onInit: () => void;
  onSelect: (focus: Focus) => void;
  onOpen: (id: string) => void;
  onHover: (focus: Focus) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitAll: () => void;
  onToggleDirection: () => void;
  onToggleEdges: () => void;
  onToggleLabels: () => void;
}) {
  return (
    <ReactFlow<ArchFlowNode, ArchFlowEdge>
      nodes={elements.nodes}
      edges={elements.edges}
      nodeTypes={NODE_TYPES}
      edgeTypes={EDGE_TYPES}
      colorMode={colorMode}
      onInit={onInit}
      minZoom={0.12}
      maxZoom={2.2}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      panOnScroll
      zoomOnDoubleClick={false}
      proOptions={{ hideAttribution: true }}
      onNodeClick={(_, node) => onSelect({ type: "node", id: node.id })}
      onNodeDoubleClick={(_, node) => onOpen(node.id)}
      onEdgeClick={(_, edge) => onSelect({ type: "edge", id: edge.id })}
      onPaneClick={() => onSelect(null)}
      onNodeMouseEnter={(_, node) => onHover({ type: "node", id: node.id })}
      onNodeMouseLeave={() => onHover(null)}
      onEdgeMouseEnter={(_, edge) => onHover({ type: "edge", id: edge.id })}
      onEdgeMouseLeave={() => onHover(null)}
    >
      <Background variant={BackgroundVariant.Dots} color="var(--graph-dots)" gap={24} size={1.2} />
      <MiniMap
        pannable
        zoomable
        position="bottom-right"
        className="!mb-12 !rounded-xl !border !border-border/90 !shadow-sm max-lg:!hidden"
        nodeColor={(node) => (node.type === "frame" ? "transparent" : "var(--info)")}
        nodeStrokeColor={(node) => (node.type === "frame" ? "var(--border)" : "transparent")}
        maskColor="color-mix(in srgb, var(--canvas) 72%, transparent)"
        style={{ backgroundColor: "var(--card)", width: 152, height: 102 }}
      />
      <CanvasDock
        model={model}
        direction={direction}
        showAllEdges={showAllEdges}
        showEdgeLabels={showEdgeLabels}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onResetZoom={onResetZoom}
        onFitAll={onFitAll}
        onToggleDirection={onToggleDirection}
        onToggleEdges={onToggleEdges}
        onToggleLabels={onToggleLabels}
      />
    </ReactFlow>
  );
}
