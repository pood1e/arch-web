import { getSmoothStepPath, type NodeHandle, Position, type XYPosition } from "@xyflow/react";
import type { Rect, Route } from "@/layout/geometry";
import { type DiagramModel, LayoutDirection } from "@/model/diagram";

const CORNER_RADIUS = 10;

/**
 * 基于 ELK 正交避障路由点生成平滑圆角 SVG 路径，并将标签置于最长线段中点；
 * 缺失路由点时退回 React Flow 平滑折线。
 */
export function routeEdges(
  model: DiagramModel,
  boxes: Map<string, Rect>,
  elkPaths: Map<string, XYPosition[]>,
  direction: LayoutDirection,
): { handles: Map<string, NodeHandle[]>; routes: Map<string, Route> } {
  const handles = new Map<string, NodeHandle[]>();
  const routes = new Map<string, Route>();

  const attach = (
    nodeId: string,
    handleId: string,
    type: NodeHandle["type"],
    position: Position,
    point: XYPosition,
  ) => {
    const box = boxes.get(nodeId);
    if (!box) throw new Error(`节点 ${nodeId} 缺少布局结果`);
    handles.set(nodeId, [
      ...(handles.get(nodeId) ?? []),
      {
        id: handleId,
        type,
        position,
        x: Math.max(0, Math.min(box.width, point.x - box.x)),
        y: Math.max(0, Math.min(box.height, point.y - box.y)),
        width: 1,
        height: 1,
      },
    ]);
  };

  for (const [id, edge] of model.edges) {
    const sourceBox = boxes.get(edge.source);
    const targetBox = boxes.get(edge.target);
    if (!sourceBox || !targetBox) throw new Error(`连线 ${id} 缺少布局结果`);

    const rawPoints = elkPaths.get(id);
    if (rawPoints && rawPoints.length >= 2) {
      const points = simplifyPoints(rawPoints);
      const first = points[0];
      const last = points[points.length - 1];
      const sourcePos = sideOf(sourceBox, first);
      const targetPos = sideOf(targetBox, last);
      const path = roundedOrthogonalPath(points, CORNER_RADIUS);
      const label = labelPosition(points);
      attach(edge.source, `${id}:source`, "source", sourcePos, first);
      attach(edge.target, `${id}:target`, "target", targetPos, last);
      routes.set(id, {
        sourceHandle: `${id}:source`,
        targetHandle: `${id}:target`,
        path,
        points,
        label,
      });
      continue;
    }

    const fallback = fallbackRoute(sourceBox, targetBox, direction);
    attach(edge.source, `${id}:source`, "source", fallback.sourcePos, fallback.source);
    attach(edge.target, `${id}:target`, "target", fallback.targetPos, fallback.target);
    routes.set(id, {
      sourceHandle: `${id}:source`,
      targetHandle: `${id}:target`,
      path: fallback.path,
      points: [fallback.source, fallback.target],
      label: fallback.label,
    });
  }

  return { handles, routes };
}

/** 去除重合与共线的冗余中间点。 */
export function simplifyPoints(points: XYPosition[]): XYPosition[] {
  const deduped: XYPosition[] = [];
  for (const pt of points) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      deduped.push(pt);
    }
  }
  if (deduped.length <= 2) return deduped;
  const result: XYPosition[] = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i++) {
    const a = result[result.length - 1];
    const b = deduped[i];
    const c = deduped[i + 1];
    const sameX = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
    const sameY = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
    if (!sameX && !sameY) result.push(b);
  }
  result.push(deduped[deduped.length - 1]);
  return result;
}

/** 将折线拐角转换为平滑二次贝塞尔圆角 SVG 路径。 */
export function roundedOrthogonalPath(points: XYPosition[], radius: number): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
  if (points.length === 2) {
    return `M ${fmt(points[0].x)} ${fmt(points[0].y)} L ${fmt(points[1].x)} ${fmt(points[1].y)}`;
  }
  const cmds: string[] = [`M ${fmt(points[0].x)} ${fmt(points[0].y)}`];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(radius, d1 * 0.45, d2 * 0.45);
    if (r < 0.5) {
      cmds.push(`L ${fmt(curr.x)} ${fmt(curr.y)}`);
      continue;
    }
    const p1x = curr.x - ((curr.x - prev.x) / d1) * r;
    const p1y = curr.y - ((curr.y - prev.y) / d1) * r;
    const p2x = curr.x + ((next.x - curr.x) / d2) * r;
    const p2y = curr.y + ((next.y - curr.y) / d2) * r;
    cmds.push(`L ${fmt(p1x)} ${fmt(p1y)} Q ${fmt(curr.x)} ${fmt(curr.y)} ${fmt(p2x)} ${fmt(p2y)}`);
  }
  const last = points[points.length - 1];
  cmds.push(`L ${fmt(last.x)} ${fmt(last.y)}`);
  return cmds.join(" ");
}

/** 选出最长直线段的中点放置连线标签，避开短拐角与端点。 */
export function labelPosition(points: XYPosition[]): XYPosition {
  if (points.length < 2) return points[0] ?? { x: 0, y: 0 };
  let bestIndex = 0;
  let bestScore = -1;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    // 轻微偏好中间段，减少与起止节点边框的重叠。
    const middleBoost = points.length > 3 && i > 0 && i < points.length - 2 ? 1.15 : 1;
    const score = len * middleBoost;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  const a = points[bestIndex];
  const b = points[bestIndex + 1];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function sideOf(box: Rect, pt: XYPosition): Position {
  const distances: [Position, number][] = [
    [Position.Top, Math.abs(pt.y - box.y)],
    [Position.Bottom, Math.abs(pt.y - (box.y + box.height))],
    [Position.Left, Math.abs(pt.x - box.x)],
    [Position.Right, Math.abs(pt.x - (box.x + box.width))],
  ];
  distances.sort((a, b) => a[1] - b[1]);
  return distances[0][0];
}

function fallbackRoute(sourceBox: Rect, targetBox: Rect, direction: LayoutDirection) {
  const horizontal = direction === LayoutDirection.LEFT_RIGHT;
  if (horizontal) {
    const backwards = targetBox.x + targetBox.width <= sourceBox.x;
    const sourcePos = backwards ? Position.Left : Position.Right;
    const targetPos = backwards ? Position.Right : Position.Left;
    const source = {
      x: backwards ? sourceBox.x : sourceBox.x + sourceBox.width,
      y: sourceBox.y + sourceBox.height / 2,
    };
    const target = {
      x: backwards ? targetBox.x + targetBox.width : targetBox.x,
      y: targetBox.y + targetBox.height / 2,
    };
    const [path, labelX, labelY] = getSmoothStepPath({
      sourceX: source.x,
      sourceY: source.y,
      sourcePosition: sourcePos,
      targetX: target.x,
      targetY: target.y,
      targetPosition: targetPos,
      borderRadius: CORNER_RADIUS,
    });
    return { source, target, sourcePos, targetPos, path, label: { x: labelX, y: labelY } };
  }
  const upward = targetBox.y + targetBox.height <= sourceBox.y;
  const sourcePos = upward ? Position.Top : Position.Bottom;
  const targetPos = upward ? Position.Bottom : Position.Top;
  const source = {
    x: sourceBox.x + sourceBox.width / 2,
    y: upward ? sourceBox.y : sourceBox.y + sourceBox.height,
  };
  const target = {
    x: targetBox.x + targetBox.width / 2,
    y: upward ? targetBox.y + targetBox.height : targetBox.y,
  };
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX: source.x,
    sourceY: source.y,
    sourcePosition: sourcePos,
    targetX: target.x,
    targetY: target.y,
    targetPosition: targetPos,
    borderRadius: CORNER_RADIUS,
  });
  return { source, target, sourcePos, targetPos, path, label: { x: labelX, y: labelY } };
}

function fmt(n: number): string {
  return Number(n.toFixed(1)).toString();
}
