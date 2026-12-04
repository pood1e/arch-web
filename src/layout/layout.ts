import { runElk } from "@elk-engine";
import type { XYPosition } from "@xyflow/react";
import type { ElkExtendedEdge, ElkNode, ElkPort } from "elkjs/lib/elk-api.js";
import {
  FRAME_PADDING,
  frameHeader,
  type Geometry,
  measureLeaf,
  type Rect,
} from "@/layout/geometry";
import type { LayoutHints } from "@/layout/hints";
import { routeEdges } from "@/layout/routes";
import { Change, type DiagramNode, LayoutDirection } from "@/model/diagram";
import { type DiagramView, isDomainBox } from "@/model/views";

function baseLayoutOptions(direction: LayoutDirection) {
  const horizontal = direction === LayoutDirection.LEFT_RIGHT;
  return {
    "elk.algorithm": "layered",
    "elk.direction": horizontal ? "RIGHT" : "DOWN",
    "elk.hierarchyHandling": "INCLUDE_CHILDREN",
    "elk.edgeRouting": "ORTHOGONAL",
    "elk.spacing.nodeNode": horizontal ? "26" : "24",
    "elk.layered.spacing.nodeNodeBetweenLayers": horizontal ? "84" : "46",
    "elk.layered.spacing.edgeNodeBetweenLayers": "10",
    "elk.layered.spacing.edgeEdgeBetweenLayers": "6",
    "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
    "elk.layered.cycleBreaking.strategy": "GREEDY",
    "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
  };
}

/**
 * 使用 ELK 分层算法排布嵌套容器与节点端口，支持自上而下与自左向右两种方向；
 * 由 ports 均匀错开多边锚点，再经 routeEdges 生成流畅的贝塞尔曲线。
 */
export async function layoutDiagram(
  view: DiagramView,
  { partitions, callWeights }: LayoutHints,
  direction: LayoutDirection = view.model.direction,
): Promise<Geometry> {
  const { model } = view;
  const resolvedDir =
    direction === LayoutDirection.UNSPECIFIED ? LayoutDirection.TOP_DOWN : direction;
  const horizontal = resolvedDir === LayoutDirection.LEFT_RIGHT;

  const rootOf = (id: string): string => {
    let cur = model.nodes.get(id);
    while (cur?.parent) cur = model.nodes.get(cur.parent);
    return cur?.id ?? id;
  };
  const partitioned = partitions.size > 0;
  const isPeerContainerEdge = (source: string, target: string) => {
    if (!partitioned) return false;
    const srcRoot = rootOf(source);
    const dstRoot = rootOf(target);
    return (
      srcRoot !== dstRoot &&
      model.children.has(srcRoot) &&
      model.children.has(dstRoot) &&
      (partitions.get(srcRoot) ?? 0) === (partitions.get(dstRoot) ?? 0)
    );
  };

  const ports = new Map<string, ElkPort[]>();
  const addPort = (nodeId: string, portId: string, side: "NORTH" | "SOUTH" | "EAST" | "WEST") =>
    ports.set(nodeId, [
      ...(ports.get(nodeId) ?? []),
      { id: portId, width: 0, height: 0, layoutOptions: { "elk.port.side": side } },
    ]);

  const elkEdges: ElkExtendedEdge[] = [];
  for (const [id, edge] of model.edges) {
    // 同分区并列容器之间的横向耦合不参与主轴分层约束，避免把同层容器压到下一层。
    if (isPeerContainerEdge(edge.source, edge.target)) continue;
    addPort(edge.source, `${id}:source`, horizontal ? "EAST" : "SOUTH");
    addPort(edge.target, `${id}:target`, horizontal ? "WEST" : "NORTH");
    const calls = callWeights.get(id) ?? 0;
    const srcPart = partitioned ? (partitions.get(rootOf(edge.source)) ?? 0) : undefined;
    const dstPart = partitioned ? (partitions.get(rootOf(edge.target)) ?? 0) : undefined;
    // 跨层回指边（如下层回调上层认证/诊断）不赋予正向分层权重，防止破坏架构分层。
    const upward = srcPart !== undefined && dstPart !== undefined && srcPart > dstPart;
    elkEdges.push({
      id,
      sources: [`${id}:source`],
      targets: [`${id}:target`],
      layoutOptions: {
        "elk.layered.priority.direction": String(upward ? 0 : calls * 10),
        "elk.layered.priority.shortness": String(calls),
      },
    });
  }

  const declare = (node: DiagramNode, partition?: number): ElkNode => {
    const children = model.children.get(node.id);
    if (!children) {
      const size = measureLeaf(node, {
        hasDomainBadge: isDomainBox(view, node.id),
        hasChangeBadge: node.change !== Change.UNSPECIFIED,
      });
      return {
        id: node.id,
        ...size,
        ports: ports.get(node.id),
        layoutOptions: {
          "elk.portConstraints": "FIXED_SIDE",
          ...(partition !== undefined ? { "elk.partitioning.partition": String(partition) } : {}),
        },
      };
    }
    return {
      id: node.id,
      children: children.map((child) => declare(child)),
      layoutOptions: {
        "elk.padding": `[top=${frameHeader(node)},left=${FRAME_PADDING},bottom=${FRAME_PADDING},right=${FRAME_PADDING}]`,
        ...(partition !== undefined ? { "elk.partitioning.partition": String(partition) } : {}),
      },
    };
  };

  const roots = [...model.nodes.values()].filter((node) => !node.parent);
  const declaredRoots = roots.map((node) =>
    declare(node, partitioned ? (partitions.get(node.id) ?? 0) : undefined),
  );
  const result = await runElk(
    {
      id: "root",
      children: declaredRoots,
      edges: elkEdges,
      layoutOptions: {
        "elk.padding": "[top=32,left=32,bottom=32,right=32]",
        ...(partitioned ? { "elk.partitioning.activate": "true" } : {}),
      },
    },
    baseLayoutOptions(resolvedDir),
  );

  const boxes = new Map<string, Rect>();
  const endpoints = new Map<string, XYPosition>();
  const flatten = (node: ElkNode, origin: XYPosition) => {
    const box = {
      x: origin.x + (node.x ?? 0),
      y: origin.y + (node.y ?? 0),
      width: node.width ?? 0,
      height: node.height ?? 0,
    };
    boxes.set(node.id, box);
    for (const port of node.ports ?? []) {
      endpoints.set(port.id, { x: box.x + (port.x ?? 0), y: box.y + (port.y ?? 0) });
    }
    for (const child of node.children ?? []) flatten(child, box);
  };
  for (const node of result.children ?? []) flatten(node, { x: 0, y: 0 });

  return { boxes, ...routeEdges(model, boxes, endpoints, resolvedDir) };
}
