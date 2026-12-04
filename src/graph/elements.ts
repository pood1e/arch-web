import { type Edge, MarkerType, type Node, type NodeHandle } from "@xyflow/react";
import { type Highlight, matchesQuery } from "@/graph/highlight";
import type { Geometry, Route } from "@/layout/geometry";
import {
  ancestors,
  type DiagramEdge,
  type DiagramNode,
  domainLeaves,
  EdgeKind,
  isContainer,
  type Repository,
} from "@/model/diagram";
import { type DiagramView, isDomainBox } from "@/model/views";

export interface DiagramNodeData extends Record<string, unknown> {
  node: DiagramNode;
  /** 容器嵌套深度，用于层次化配色。 */
  depth: number;
  /** 与最近一级声明仓库的容器不同时才展示来源仓库。 */
  repository?: Repository;
  /** 折叠为方框的领域所含叶子节点数。 */
  members?: number;
  handles: NodeHandle[];
  dimmed: boolean;
  /** 链路漫游时在历史步骤中被访问过。 */
  trailed: boolean;
  /** 链路漫游时展示的步骤编号徽标。 */
  stepBadges?: number[];
}

export type FrameFlowNode = Node<DiagramNodeData, "frame">;
export type LeafFlowNode = Node<DiagramNodeData, "leaf">;
export type ArchFlowNode = FrameFlowNode | LeafFlowNode;
export type ArchFlowEdge = Edge<
  { edge: DiagramEdge; route: Route; focused: boolean; trailed: boolean },
  "flow"
>;
export interface Elements {
  nodes: ArchFlowNode[];
  edges: ArchFlowEdge[];
}

const EDGE_COLORS: Record<EdgeKind, string> = {
  [EdgeKind.UNSPECIFIED]: "var(--info)",
  [EdgeKind.CALL]: "var(--info)",
  [EdgeKind.DATA]: "var(--primary)",
  [EdgeKind.EVENT]: "var(--success)",
  [EdgeKind.CONFIG]: "var(--violet)",
  [EdgeKind.FEEDBACK]: "var(--warning)",
};

export const EDGE_KIND_LABELS: Record<EdgeKind, string> = {
  [EdgeKind.UNSPECIFIED]: "同步调用",
  [EdgeKind.CALL]: "同步调用",
  [EdgeKind.DATA]: "数据流",
  [EdgeKind.EVENT]: "异步事件",
  [EdgeKind.CONFIG]: "配置依赖",
  [EdgeKind.FEEDBACK]: "反馈回环",
};

export function edgeColor(kind: EdgeKind): string {
  return EDGE_COLORS[kind] ?? "var(--info)";
}

export function edgeDash(kind: EdgeKind): string | undefined {
  if (kind === EdgeKind.EVENT) return "7 4";
  if (kind === EdgeKind.CONFIG) return "2.5 3.5";
  if (kind === EdgeKind.FEEDBACK) return "4 3";
  return undefined;
}

/** 由布局结果生成 React Flow 元素；容器按嵌套深度分层，连线位于容器之上、叶子位于顶层。 */
export function buildElements(view: DiagramView, geometry: Geometry): Elements {
  const { model } = view;
  const nodes = [...model.nodes.values()].map((node): ArchFlowNode => {
    const box = geometry.boxes.get(node.id);
    if (!box) throw new Error(`节点 ${node.id} 缺少布局结果`);
    const container = isContainer(node);
    const handles = geometry.handles.get(node.id) ?? [];
    const chain = ancestors(model, node.id);
    const inherited = chain.findLast((ancestor) => ancestor.repository)?.repository;
    const repository =
      node.repository !== inherited ? model.repositories.get(node.repository) : undefined;
    return {
      id: node.id,
      type: container ? "frame" : "leaf",
      position: { x: box.x, y: box.y },
      width: box.width,
      height: box.height,
      measured: { width: box.width, height: box.height },
      handles,
      data: {
        node,
        depth: chain.length,
        repository,
        members: isDomainBox(view, node.id) ? domainLeaves(view.source, node.id).length : undefined,
        handles,
        dimmed: false,
        trailed: false,
      },
      zIndex: container ? chain.length : 20,
      draggable: false,
      style: { pointerEvents: "none" },
    };
  });
  const edges = [...model.edges].map(([id, edge]): ArchFlowEdge => {
    const route = geometry.routes.get(id);
    if (!route) throw new Error(`连线 ${id} 缺少布局结果`);
    const color = edgeColor(edge.kind);
    const marker = { type: MarkerType.ArrowClosed, color, width: 14, height: 14 };
    return {
      id,
      type: "flow",
      source: edge.source,
      target: edge.target,
      sourceHandle: route.sourceHandle,
      targetHandle: route.targetHandle,
      data: { edge, route, focused: false, trailed: false },
      zIndex: 10,
      markerEnd: marker,
      markerStart: edge.bidirectional ? marker : undefined,
      style: { stroke: color, strokeWidth: 1.5, strokeDasharray: edgeDash(edge.kind) },
    };
  });
  return { nodes: nodes.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)), edges };
}

/** 叠加选中、搜索、聚焦、链路漫游与连线标签状态。 */
export function decorateElements(
  elements: Elements,
  view: DiagramView,
  state: {
    selectedId?: string;
    highlight: Highlight | null;
    query: string;
    showAllEdges: boolean;
    showEdgeLabels: boolean;
  },
): Elements {
  const { selectedId, highlight, query, showAllEdges, showEdgeLabels } = state;
  const matched = (id: string) => matchesQuery(view, id, query);
  const nodes = elements.nodes.map((node): ArchFlowNode => {
    const selected = node.id === selectedId;
    if (node.type === "frame") return selected ? { ...node, selected } : node;
    const inMain = !highlight || highlight.nodes.has(node.id);
    const inTrail = !inMain && !!highlight?.trailNodes?.has(node.id);
    const dimmed = !matched(node.id) || (!inMain && !inTrail);
    const stepBadges = highlight?.stepBadges?.get(node.id);
    return {
      ...node,
      selected,
      data: { ...node.data, dimmed, trailed: inTrail, stepBadges },
    };
  });
  const edges = elements.edges.flatMap((edge) => {
    const focused = highlight?.edges.has(edge.id) ?? false;
    const trailed = !focused && (highlight?.trailEdges?.has(edge.id) ?? false);
    if (!focused && !trailed && !showAllEdges) return [];
    const faded =
      (!!highlight && !focused && !trailed) || !(matched(edge.source) || matched(edge.target));
    const displayLabel =
      edge.data?.edge.label && (focused || (!highlight && showEdgeLabels && !faded))
        ? edge.data.edge.label
        : undefined;
    return [
      {
        ...edge,
        label: displayLabel,
        zIndex: focused ? 25 : trailed ? 15 : 10,
        data: edge.data ? { ...edge.data, focused, trailed } : edge.data,
        style: {
          ...edge.style,
          opacity: focused ? 1 : trailed ? 0.52 : faded ? 0.08 : 0.45,
          strokeWidth: focused ? 2.2 : trailed ? 1.7 : 1.4,
        },
      },
    ];
  });
  return { nodes, edges };
}
