import { EdgeKind } from "@/model/diagram";
import type { DiagramView } from "@/model/views";

/** 同步调用与主数据流决定布局主轴方向；事件、配置与反馈回环不破坏分层。 */
const DIRECTED_KINDS = new Set([EdgeKind.CALL, EdgeKind.DATA]);
const BAND = 10;
const CALLERS = 0;
const FOCUS = 5;
const CALLEES = 7;

export interface LayoutHints {
  /** 顶层节点的主轴分区，数值小的在前；为空时不启用分区。 */
  partitions: Map<string, number>;
  /** 视图连线代表的主向调用/数据流条数。 */
  callWeights: Map<string, number>;
}

export function layoutHints(view: DiagramView): LayoutHints {
  const { model, source } = view;
  const callWeights = new Map(
    [...model.edges.keys()].map((id): [string, number] => {
      const members = view.bundles.get(id) ?? [id];
      const calls = members.filter((raw) => {
        const edge = source.edges.get(raw);
        return !!edge && DIRECTED_KINDS.has(edge.kind);
      });
      return [id, calls.length];
    }),
  );
  return {
    partitions: view.scope ? focusPartitions(view, callWeights) : tierPartitions(view),
    callWeights,
  };
}

function tierPartitions({ model }: DiagramView): Map<string, number> {
  const roots = [...model.nodes.values()].filter((node) => !node.parent);
  if (!roots.some((node) => node.tier > 0)) return new Map();
  return new Map(roots.map((node) => [node.id, node.tier]));
}

function focusPartitions(view: DiagramView, callWeights: Map<string, number>): Map<string, number> {
  const { model, source, scope } = view;
  const rootOf = (id: string): string => {
    let node = model.nodes.get(id);
    while (node?.parent) node = model.nodes.get(node.parent);
    return node?.id ?? id;
  };
  const focus = new Set(
    [...source.domainOf].flatMap(([leaf, domain]) =>
      domain === scope && model.nodes.has(leaf) ? [rootOf(leaf)] : [],
    ),
  );
  const inbound = new Map<string, number>();
  const outbound = new Map<string, number>();
  for (const [id, edge] of model.edges) {
    const weight = callWeights.get(id) ?? 0;
    const [from, to] = [rootOf(edge.source), rootOf(edge.target)];
    if (!weight || focus.has(from) === focus.has(to)) continue;
    const [neighbour, counter] = focus.has(to) ? [from, inbound] : [to, outbound];
    counter.set(neighbour, (counter.get(neighbour) ?? 0) + weight);
  }
  const roots = [...model.nodes.values()].filter((node) => !node.parent);
  const main = Math.min(...roots.filter((node) => focus.has(node.id)).map((node) => node.tier));
  const band = (tier: number, offset: number) => tier * BAND + offset;
  return new Map(
    roots.map((node): [string, number] => {
      if (focus.has(node.id)) return [node.id, band(node.tier, FOCUS)];
      const calls = inbound.get(node.id) ?? 0;
      const called = outbound.get(node.id) ?? 0;
      if (calls > 0 && calls >= called) return [node.id, band(main, CALLERS)];
      if (called > 0) return [node.id, band(Math.max(main, node.tier), CALLEES)];
      if (node.tier < main) return [node.id, band(main, CALLERS)];
      return [node.id, node.tier === main ? band(main, FOCUS) : band(node.tier, CALLEES)];
    }),
  );
}
