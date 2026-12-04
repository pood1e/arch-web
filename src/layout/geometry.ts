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

/** 估算中英文混排文本视觉宽度（像素），区分大写字母与汉字宽度避免误判换行。 */
function measureText(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code > 0x2e80) units += 1.04;
    else if (code >= 65 && code <= 90) units += 0.72;
    else units += 0.58;
  }
  return units * fontSize;
}

/**
 * 按上下结构卡片（图标在上、标题居中、可选标签）估算紧凑尺寸。
 */
export function measureLeaf(
  node: DiagramNode,
  _options: { hasDomainBadge?: boolean; hasChangeBadge?: boolean } = {},
): { width: number; height: number } {
  const titleW = measureText(node.title, 12.8);
  const tags = node.tags.slice(0, 3);
  const tagsW = tags.length
    ? tags.reduce((sum, tag) => sum + measureText(tag, 10) + 14, 0) +
      Math.max(0, tags.length - 1) * 4
    : 0;
  const idealW = Math.max(titleW, tagsW) + 34;
  const width = Math.round(Math.min(196, Math.max(142, idealW)));
  const titleLines = titleW > width - 24 ? 2 : 1;
  const baseH = titleLines === 2 ? 124 : 104;
  const height = tags.length ? baseH + 24 : baseH;
  return { width, height };
}
