import type { NodeHandle, XYPosition } from "@xyflow/react";
import { type DiagramNode, NodeKind } from "@/model/diagram";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Route {
  sourceHandle: string;
  targetHandle: string;
  path: string;
  points: XYPosition[];
  label: XYPosition;
}

/** 布局结果：节点绝对坐标、端口句柄与避障正交路径。 */
export interface Geometry {
  boxes: Map<string, Rect>;
  handles: Map<string, NodeHandle[]>;
  routes: Map<string, Route>;
}

export const FRAME_PADDING = 20;

const FRAME_HEADER: Partial<Record<NodeKind, number>> = {
  [NodeKind.ZONE]: 66,
  [NodeKind.LAYER]: 60,
  [NodeKind.GROUP]: 56,
};

export function frameHeader(node: DiagramNode): number {
  return FRAME_HEADER[node.kind] ?? 54;
}

/** 估算中英文混排文本视觉宽度（像素）。 */
function measureText(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    units += ch.charCodeAt(0) > 0x2e80 ? 1.0 : 0.56;
  }
  return units * fontSize;
}

/**
 * 按节点文本与标签估算紧凑且不截断的卡片尺寸。
 */
export function measureLeaf(
  node: DiagramNode,
  options: { hasDomainBadge?: boolean; hasChangeBadge?: boolean } = {},
): { width: number; height: number } {
  const titleW =
    measureText(node.title, 13.5) +
    (options.hasDomainBadge ? 56 : 0) +
    (options.hasChangeBadge ? 40 : 0);
  const subtitleW = node.subtitle ? measureText(node.subtitle, 11.5) : 0;
  const tagsW = node.tags.length
    ? node.tags.reduce((sum, tag) => sum + measureText(tag, 10.5) + 18, 0) +
      Math.max(0, node.tags.length - 1) * 6
    : 0;
  // 左侧大图标块（44px）+ 间距与内边距（42px）
  const contentW = Math.max(titleW, subtitleW, tagsW) + 86;
  const width = Math.round(Math.min(320, Math.max(220, contentW)));
  const hasBottomMeta = node.tags.length > 0 || !!node.repository;
  const height = hasBottomMeta ? 84 : node.subtitle ? 66 : 58;
  return { width, height };
}
