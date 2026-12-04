import {
  type DiagramNode,
  domainLeaves,
  type Flow,
  type FlowStep,
  isContainer,
  leavesOf,
  noteLeaves,
} from "@/model/diagram";
import { type DiagramView, isDomainBox, represent } from "@/model/views";

/**
 * 当前聚焦对象：节点、连线、仓库、要点或核心链路步骤（step = -1 表示整条链路总览）。
 */
export type Focus =
  | { type: "node"; id: string }
  | { type: "edge"; id: string }
  | { type: "repository"; id: string }
  | { type: "note"; id: string }
  | { type: "flow"; id: string; step: number }
  | null;

export interface Highlight {
  nodes: Set<string>;
  edges: Set<string>;
  trailNodes?: Set<string>;
  trailEdges?: Set<string>;
  stepBadges?: Map<string, number[]>;
}

/** 计算聚焦对象在当前视图中的高亮集合与步骤徽标。 */
export function focusHighlight(view: DiagramView, focus: Focus): Highlight | null {
  if (!focus) return null;
  const { model, source } = view;
  if (focus.type === "edge") {
    const id = model.edges.has(focus.id) ? focus.id : view.bundleOf.get(focus.id);
    const edge = id && model.edges.get(id);
    return id && edge ? { nodes: new Set([edge.source, edge.target]), edges: new Set([id]) } : null;
  }
  if (focus.type === "flow") {
    const flow = source.flows.find((item) => item.id === focus.id);
    return flow ? flowHighlight(view, flow, focus.step) : null;
  }
  const members = focusMembers(view, focus);
  if (!members) return null;
  const highlight: Highlight = { nodes: new Set(members), edges: new Set() };
  for (const [id, edge] of model.edges) {
    if (!members.has(edge.source) && !members.has(edge.target)) continue;
    highlight.edges.add(id);
    if (focus.type === "node") {
      highlight.nodes.add(edge.source);
      highlight.nodes.add(edge.target);
    }
  }
  return highlight;
}

function flowHighlight(view: DiagramView, flow: Flow, activeStep: number): Highlight {
  const nodes = new Set<string>();
  const edges = new Set<string>();
  const trailNodes = new Set<string>();
  const trailEdges = new Set<string>();
  const stepBadges = new Map<string, number[]>();

  const projectStep = (step: FlowStep) => {
    const stepNodes = new Set<string>();
    const stepEdges = new Set<string>();
    for (const rawId of step.nodes) {
      for (const leaf of leavesOf(view.source, rawId)) {
        const rep = represent(view, leaf);
        if (rep) stepNodes.add(rep);
      }
    }
    for (const rawEdgeId of step.edges) {
      const viewEdgeId = view.model.edges.has(rawEdgeId) ? rawEdgeId : view.bundleOf.get(rawEdgeId);
      if (viewEdgeId && view.model.edges.has(viewEdgeId)) {
        stepEdges.add(viewEdgeId);
        const edge = view.model.edges.get(viewEdgeId);
        if (edge) {
          stepNodes.add(edge.source);
          stepNodes.add(edge.target);
        }
      }
    }
    return { stepNodes, stepEdges };
  };

  flow.steps.forEach((step, idx) => {
    const { stepNodes, stepEdges } = projectStep(step);
    const num = idx + 1;
    if (activeStep < 0 || idx === activeStep) {
      for (const n of stepNodes) {
        nodes.add(n);
        const list = stepBadges.get(n) ?? [];
        if (!list.includes(num)) list.push(num);
        stepBadges.set(n, list);
      }
      for (const e of stepEdges) edges.add(e);
    } else if (idx < activeStep) {
      for (const n of stepNodes) trailNodes.add(n);
      for (const e of stepEdges) trailEdges.add(e);
    }
  });

  return { nodes, edges, trailNodes, trailEdges, stepBadges };
}

function focusMembers(
  view: DiagramView,
  focus: Exclude<Focus, null | { type: "edge" } | { type: "flow" }>,
): Set<string> | null {
  const { source } = view;
  if (focus.type === "repository")
    return projected(
      view,
      [...source.nodes.values()]
        .filter((node) => !isContainer(node) && node.repository === focus.id)
        .map((node) => node.id),
    );
  if (focus.type === "note") {
    const note = source.notes[Number(focus.id)];
    return note ? projected(view, noteLeaves(source, note)) : null;
  }
  return view.model.nodes.has(focus.id) ? new Set(leavesOf(view.model, focus.id)) : null;
}

function projected(view: DiagramView, leaves: string[]): Set<string> {
  return new Set(leaves.flatMap((leaf) => represent(view, leaf) ?? []));
}

/** 领域方框匹配其名称或任一成员；其余节点匹配 ID、名称、副标题、标签与仓库。 */
export function matchesQuery(view: DiagramView, id: string, query: string): boolean {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return true;
  const ids = isDomainBox(view, id) ? [id, ...domainLeaves(view.source, id)] : [id];
  return ids.some((candidate) => {
    const node = view.model.nodes.get(candidate) ?? view.source.nodes.get(candidate);
    return !!node && nodeMatches(node, term);
  });
}

function nodeMatches(node: DiagramNode, term: string): boolean {
  return [node.id, node.title, node.subtitle, node.repository, ...node.tags].some((value) =>
    value.toLocaleLowerCase().includes(term),
  );
}
