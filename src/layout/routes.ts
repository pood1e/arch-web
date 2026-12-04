import { getBezierPath, type NodeHandle, Position, type XYPosition } from "@xyflow/react";
import type { Rect, Route } from "@/layout/geometry";
import { type DiagramModel, LayoutDirection } from "@/model/diagram";

/**
 * 以 ELK 分配的端口坐标为锚点生成流畅的贝塞尔连线：
 * 纵向布局按上下位置自动选择底→顶或顶→底；横向布局按左右位置自动选择右→左或左→右，
 * 避免回流连线穿过节点本体。
 */
export function routeEdges(
  model: DiagramModel,
  boxes: Map<string, Rect>,
  ports: Map<string, XYPosition>,
  direction: LayoutDirection,
): { handles: Map<string, NodeHandle[]>; routes: Map<string, Route> } {
  const handles = new Map<string, NodeHandle[]>();
  const routes = new Map<string, Route>();
  const horizontal = direction === LayoutDirection.LEFT_RIGHT;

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
    const sourcePort = ports.get(`${id}:source`);
    const targetPort = ports.get(`${id}:target`);
    const lateral = !sourcePort || !targetPort;

    let sourcePosition: Position;
    let targetPosition: Position;
    let source: XYPosition;
    let target: XYPosition;

    const separatedX =
      targetBox.x + targetBox.width <= sourceBox.x || sourceBox.x + sourceBox.width <= targetBox.x;
    const separatedY =
      targetBox.y + targetBox.height <= sourceBox.y ||
      sourceBox.y + sourceBox.height <= targetBox.y;

    if (
      horizontal
        ? !(separatedY && (lateral || !separatedX))
        : separatedX && (lateral || !separatedY)
    ) {
      const backwards = targetBox.x + targetBox.width <= sourceBox.x;
      sourcePosition = backwards ? Position.Left : Position.Right;
      targetPosition = backwards ? Position.Right : Position.Left;
      source = {
        x: backwards ? sourceBox.x : sourceBox.x + sourceBox.width,
        y: clamp(
          sourcePort?.y ?? sourceBox.y + sourceBox.height / 2,
          sourceBox.y + 8,
          sourceBox.y + sourceBox.height - 8,
        ),
      };
      target = {
        x: backwards ? targetBox.x + targetBox.width : targetBox.x,
        y: clamp(
          targetPort?.y ?? targetBox.y + targetBox.height / 2,
          targetBox.y + 8,
          targetBox.y + targetBox.height - 8,
        ),
      };
    } else {
      const upward = targetBox.y + targetBox.height <= sourceBox.y;
      sourcePosition = upward ? Position.Top : Position.Bottom;
      targetPosition = upward ? Position.Bottom : Position.Top;
      source = {
        x: clamp(
          sourcePort?.x ?? sourceBox.x + sourceBox.width / 2,
          sourceBox.x + 12,
          sourceBox.x + sourceBox.width - 12,
        ),
        y: upward ? sourceBox.y : sourceBox.y + sourceBox.height,
      };
      target = {
        x: clamp(
          targetPort?.x ?? targetBox.x + targetBox.width / 2,
          targetBox.x + 12,
          targetBox.x + targetBox.width - 12,
        ),
        y: upward ? targetBox.y + targetBox.height : targetBox.y,
      };
    }

    const [path, labelX, labelY] = getBezierPath({
      sourceX: source.x,
      sourceY: source.y,
      sourcePosition,
      targetX: target.x,
      targetY: target.y,
      targetPosition,
      curvature: 0.3,
    });
    attach(edge.source, `${id}:source`, "source", sourcePosition, source);
    attach(edge.target, `${id}:target`, "target", targetPosition, target);
    routes.set(id, {
      sourceHandle: `${id}:source`,
      targetHandle: `${id}:target`,
      path,
      points: [source, target],
      label: { x: labelX, y: labelY },
    });
  }

  return { handles, routes };
}

function clamp(value: number, min: number, max: number): number {
  return min > max ? (min + max) / 2 : Math.max(min, Math.min(max, value));
}
