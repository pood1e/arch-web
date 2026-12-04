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

  const ports = new Map<string, ElkPort[]>();
  const addPort = (nodeId: string, portId: string, side: "NORTH" | "SOUTH" | "EAST" | "WEST") =>
    ports.set(nodeId, [
      ...(ports.get(nodeId) ?? []),
      { id: portId, width: 0, height: 0, layoutOptions: { "elk.port.side": side } },
    ]);

  for (const [id, edge] of model.edges) {
    addPort(edge.source, `${id}:source`, horizontal ? "EAST" : "SOUTH");
    addPort(edge.target, `${id}:target`, horizontal ? "WEST" : "NORTH");
  }

  const declare = (node: DiagramNode): ElkNode => {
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
        layoutOptions: { "elk.portConstraints": "FIXED_SIDE" },
      };
    }
    return {
      id: node.id,
      children: children.map(declare),
      layoutOptions: {
        "elk.padding": `[top=${frameHeader(node)},left=${FRAME_PADDING},bottom=${FRAME_PADDING},right=${FRAME_PADDING}]`,
      },
    };
  };

  const roots = [...model.nodes.values()].filter((node) => !node.parent);
  const partitioned = partitions.size > 0;
  const result = await runElk(
    {
      id: "root",
      children: roots.map((node) => {
        const declared = declare(node);
        if (partitioned) {
          declared.layoutOptions = {
            ...declared.layoutOptions,
            "elk.partitioning.partition": String(partitions.get(node.id) ?? 0),
          };
        }
        return declared;
      }),
      edges: [...model.edges].map(([id]): ElkExtendedEdge => {
        const calls = callWeights.get(id) ?? 0;
        return {
          id,
          sources: [`${id}:source`],
          targets: [`${id}:target`],
          layoutOptions: {
            "elk.layered.priority.direction": String(calls * 10),
            "elk.layered.priority.shortness": String(calls),
          },
        };
      }),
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
