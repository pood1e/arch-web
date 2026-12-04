import { runElk } from "@elk-engine";
import type { XYPosition } from "@xyflow/react";
import type { ElkExtendedEdge, ElkNode } from "elkjs/lib/elk-api.js";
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
    "elk.spacing.nodeNode": "30",
    "elk.spacing.edgeNode": "20",
    "elk.spacing.edgeEdge": "14",
    "elk.layered.spacing.nodeNodeBetweenLayers": horizontal ? "108" : "64",
    "elk.layered.spacing.edgeNodeBetweenLayers": "20",
    "elk.layered.spacing.edgeEdgeBetweenLayers": "16",
    "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
    "elk.layered.cycleBreaking.strategy": "GREEDY",
    "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
  };
}

/**
 * 使用 ELK 分层正交算法排布嵌套容器与连线，支持自上而下与自左向右两种主轴方向。
 */
export async function layoutDiagram(
  view: DiagramView,
  { partitions, callWeights }: LayoutHints,
  direction: LayoutDirection = view.model.direction,
): Promise<Geometry> {
  const { model } = view;
  const resolvedDir =
    direction === LayoutDirection.UNSPECIFIED ? LayoutDirection.TOP_DOWN : direction;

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
      edges: [...model.edges].map(([id, edge]): ElkExtendedEdge => {
        const calls = callWeights.get(id) ?? 0;
        return {
          id,
          sources: [edge.source],
          targets: [edge.target],
          layoutOptions: {
            "elk.layered.priority.direction": String(calls * 10),
            "elk.layered.priority.shortness": String(Math.max(1, calls)),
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
  const origins = new Map<string, XYPosition>([["root", { x: 0, y: 0 }]]);
  const rawEdges: ElkExtendedEdge[] = [];

  const flatten = (node: ElkNode, origin: XYPosition) => {
    const box = {
      x: origin.x + (node.x ?? 0),
      y: origin.y + (node.y ?? 0),
      width: node.width ?? 0,
      height: node.height ?? 0,
    };
    boxes.set(node.id, box);
    origins.set(node.id, { x: box.x, y: box.y });
    if (node.edges) rawEdges.push(...node.edges);
    for (const child of node.children ?? []) flatten(child, box);
  };
  if (result.edges) rawEdges.push(...result.edges);
  for (const node of result.children ?? []) flatten(node, { x: 0, y: 0 });

  const elkPaths = new Map<string, XYPosition[]>();
  for (const edge of rawEdges) {
    const section = edge.sections?.[0];
    if (!section) continue;
    const containerId = (edge as ElkExtendedEdge & { container?: string }).container ?? "root";
    const offset = origins.get(containerId) ?? { x: 0, y: 0 };
    const pts: XYPosition[] = [
      section.startPoint,
      ...(section.bendPoints ?? []),
      section.endPoint,
    ].map((pt) => ({ x: offset.x + pt.x, y: offset.y + pt.y }));
    elkPaths.set(edge.id, pts);
  }

  return { boxes, ...routeEdges(model, boxes, elkPaths, resolvedDir) };
}
