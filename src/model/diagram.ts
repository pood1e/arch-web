import { create, fromJsonString, merge } from "@bufbuild/protobuf";
import {
  Change,
  type Diagram,
  type Edge as DiagramEdge,
  type Node as DiagramNode,
  DiagramSchema,
  type Domain,
  DomainCategory,
  EdgeKind,
  EdgeLabelMode,
  type Flow,
  type FlowStep,
  LayoutDirection,
  NodeKind,
  type Note,
  type Repository,
  Tone,
} from "@/gen/arch/v1/diagram_pb";
import { stripJsonSchema } from "@/model/json";

export type { DiagramEdge, DiagramNode, Domain, Flow, FlowStep, Note, Repository };
export { Change, DomainCategory, EdgeKind, EdgeLabelMode, LayoutDirection, NodeKind, Tone };

const CONTAINER_KINDS = new Set([NodeKind.ZONE, NodeKind.LAYER, NodeKind.GROUP]);

/** 解析后的结构图模型与查询索引。 */
export interface DiagramModel {
  title: string;
  subtitle: string;
  direction: LayoutDirection;
  edgeLabels: EdgeLabelMode;
  nodes: Map<string, DiagramNode>;
  edges: Map<string, DiagramEdge>;
  children: Map<string, DiagramNode[]>;
  repositories: Map<string, Repository>;
  notes: Note[];
  flows: Flow[];
  domains: Map<string, Domain>;
  /** 叶子节点 → 所属领域 ID；未划分领域或未归属的外部节点为空。 */
  domainOf: Map<string, string>;
}

export function isContainer(node: DiagramNode): boolean {
  return CONTAINER_KINDS.has(node.kind);
}

/** 未显式指定连线类型时默认为同步调用。 */
export function effectiveEdgeKind(kind: EdgeKind): EdgeKind {
  return kind === EdgeKind.UNSPECIFIED ? EdgeKind.CALL : kind;
}

/** 未显式指定领域分类时默认为核心领域。 */
export function effectiveDomainCategory(category: DomainCategory): DomainCategory {
  return category === DomainCategory.UNSPECIFIED ? DomainCategory.CORE : category;
}

/** 规范化连线默认 ID。 */
export function defaultEdgeId({ source, target }: Pick<DiagramEdge, "source" | "target">): string {
  return `${source}->${target}`;
}

/** 自顶层到直接父节点的容器链。 */
export function ancestors(model: DiagramModel, id: string): DiagramNode[] {
  const chain: DiagramNode[] = [];
  for (let node = model.nodes.get(id); node?.parent; ) {
    node = model.nodes.get(node.parent);
    if (node) chain.unshift(node);
  }
  return chain;
}

/** 节点自身（叶子）或其全部后代叶子。 */
export function leavesOf(model: DiagramModel, id: string): string[] {
  const children = model.children.get(id);
  return children ? children.flatMap((child) => leavesOf(model, child.id)) : [id];
}

/** 领域内的全部叶子节点，按声明顺序。 */
export function domainLeaves(model: DiagramModel, domainId: string): string[] {
  return [...model.domainOf].filter(([, id]) => id === domainId).map(([leaf]) => leaf);
}

/** 要点涉及的全部叶子节点。 */
export function noteLeaves(model: DiagramModel, note: Note): string[] {
  return [...new Set(note.nodes.flatMap((id) => leavesOf(model, id)))];
}

/** 仓库或仓库内路径的 Web 地址（支持 GitHub 与 GitLab）。 */
export function sourceUrl(repository: Repository, path: string): string {
  if (!repository.url || !path) return repository.url;
  const branch = repository.branch || "main";
  const tree = new URL(repository.url).hostname === "github.com" ? "tree" : "-/tree";
  return `${repository.url}/${tree}/${branch}/${path}`;
}

/**
 * 解析一张结构图的全部片段（路径 → Proto JSON）：逐片严格解析，
 * 按路径顺序以 Protobuf 合并语义合成，再校验引用完整性。
 */
export function parseDiagram(fragments: Readonly<Record<string, string>>): DiagramModel {
  const { diagram, problems } = mergeFragments(fragments);
  const { model, edgeProblems } = indexDiagram(diagram);
  problems.push(...edgeProblems, ...validateDiagram(diagram, model));
  if (problems.length) throw new Error(`图表数据无效：${problems.join("；")}`);
  return model;
}

const SINGULAR_FIELDS = [
  ["title", "标题"],
  ["subtitle", "副标题"],
  ["direction", "布局方向"],
  ["edgeLabels", "连线标签策略"],
] as const;

function mergeFragments(fragments: Readonly<Record<string, string>>) {
  const diagram = create(DiagramSchema);
  const paths = Object.keys(fragments).sort();
  const problems = paths.length ? [] : ["没有图表数据片段"];
  const declared = new Map<string, string>();
  for (const path of paths) {
    let fragment: Diagram;
    try {
      fragment = fromJsonString(DiagramSchema, stripJsonSchema(fragments[path]));
    } catch (error) {
      throw new Error(`图表数据无效：${path}：${error instanceof Error ? error.message : error}`);
    }
    for (const [field, label] of SINGULAR_FIELDS) {
      const value = fragment[field];
      if (!value) continue;
      const previous = declared.get(field);
      if (previous) problems.push(`${label}在 ${previous} 与 ${path} 中重复声明`);
      declared.set(field, path);
    }
    merge(DiagramSchema, diagram, fragment);
  }
  return { diagram, problems };
}

function indexDiagram(diagram: Diagram): { model: DiagramModel; edgeProblems: string[] } {
  const children = new Map<string, DiagramNode[]>();
  for (const node of diagram.nodes) {
    if (node.parent) children.set(node.parent, [...(children.get(node.parent) ?? []), node]);
  }
  const nodes = new Map(diagram.nodes.map((node) => [node.id, node]));
  const domainOf = new Map<string, string>();
  for (const node of diagram.nodes) {
    const domain = !children.has(node.id) && declaredDomain(nodes, node.id);
    if (domain) domainOf.set(node.id, domain);
  }

  const edges = new Map<string, DiagramEdge>();
  const pairCounts = new Map<string, number>();
  const edgeProblems: string[] = [];
  for (const rawEdge of diagram.edges) {
    const edge: DiagramEdge = {
      ...rawEdge,
      kind: effectiveEdgeKind(rawEdge.kind),
    };
    let id = edge.id.trim();
    if (id) {
      if (edges.has(id)) edgeProblems.push(`连线 ID ${id} 重复`);
    } else {
      const base = defaultEdgeId(edge);
      const count = (pairCounts.get(base) ?? 0) + 1;
      pairCounts.set(base, count);
      id = count === 1 ? base : `${base}#${count}`;
      while (edges.has(id)) id = `${id}_dup`;
    }
    edge.id = id;
    edges.set(id, edge);
  }

  const domains = new Map(
    diagram.domains.map((domain) => [
      domain.id,
      { ...domain, category: effectiveDomainCategory(domain.category) },
    ]),
  );

  return {
    model: {
      title: diagram.title,
      subtitle: diagram.subtitle,
      direction:
        diagram.direction === LayoutDirection.UNSPECIFIED
          ? LayoutDirection.TOP_DOWN
          : diagram.direction,
      edgeLabels: diagram.edgeLabels,
      nodes,
      edges,
      children,
      repositories: new Map(diagram.repositories.map((repo) => [repo.id, repo])),
      notes: diagram.notes,
      flows: diagram.flows,
      domains,
      domainOf,
    },
    edgeProblems,
  };
}

function declaredDomain(nodes: Map<string, DiagramNode>, id: string): string {
  const seen = new Set<string>();
  for (let node = nodes.get(id); node && !seen.has(node.id); node = nodes.get(node.parent)) {
    if (node.domain) return node.domain;
    seen.add(node.id);
  }
  return "";
}

function duplicates(ids: string[]): string[] {
  return [...new Set(ids.filter((id, index) => id && ids.indexOf(id) !== index))];
}

function validateDiagram(diagram: Diagram, model: DiagramModel): string[] {
  const problems = [
    ...duplicates(diagram.repositories.map((repo) => repo.id)).map((id) => `仓库 ${id} 重复`),
    ...duplicates(diagram.nodes.map((node) => node.id)).map((id) => `节点 ${id} 重复`),
    ...duplicates(diagram.flows.map((flow) => flow.id)).map((id) => `链路 ${id} 重复`),
    ...validateDomains(diagram, model),
  ];
  for (const node of diagram.nodes) problems.push(...validateNode(model, node));
  for (const edge of model.edges.values()) problems.push(...validateEdge(model, edge));
  for (const note of diagram.notes) {
    if (!note.title || !note.nodes.length) problems.push(`要点「${note.title}」缺少标题或节点`);
    for (const id of note.nodes)
      if (!model.nodes.has(id)) problems.push(`要点「${note.title}」引用未知节点 ${id}`);
  }
  for (const flow of diagram.flows) problems.push(...validateFlow(model, flow));
  return problems;
}

function validateNode(model: DiagramModel, node: DiagramNode): string[] {
  const problems: string[] = [];
  if (!node.id) problems.push("存在缺少 ID 的节点");
  if (!node.title) problems.push(`节点 ${node.id} 缺少标题`);
  if (node.kind === NodeKind.UNSPECIFIED) problems.push(`节点 ${node.id} 缺少 kind`);
  if (node.repository && !model.repositories.has(node.repository))
    problems.push(`节点 ${node.id} 引用未知仓库 ${node.repository}`);
  if (isContainer(node) !== model.children.has(node.id))
    problems.push(`节点 ${node.id} 的子节点与 kind 不一致`);
  if (node.parent) {
    const parent = model.nodes.get(node.parent);
    if (!parent || !isContainer(parent))
      problems.push(`节点 ${node.id} 的 parent ${node.parent} 不是容器节点`);
    if (node.tier) problems.push(`节点 ${node.id} 不是顶层节点，不能设置 tier`);
  }
  const visited = new Set([node.id]);
  for (let parent = model.nodes.get(node.parent); parent; parent = model.nodes.get(parent.parent)) {
    if (visited.has(parent.id)) {
      problems.push(`节点 ${node.id} 的 parent 存在环`);
      break;
    }
    visited.add(parent.id);
  }
  return problems;
}

function validateDomains(diagram: Diagram, model: DiagramModel): string[] {
  const problems = duplicates(diagram.domains.map((domain) => domain.id)).map(
    (id) => `领域 ${id} 重复`,
  );
  for (const domain of diagram.domains) {
    if (!domain.id || !domain.title) problems.push(`领域 ${domain.id} 缺少 ID 或标题`);
    if (model.nodes.has(domain.id)) problems.push(`领域 ${domain.id} 与节点 ID 重复`);
    if (!domainLeaves(model, domain.id).length) problems.push(`领域 ${domain.id} 没有节点`);
  }
  for (const node of diagram.nodes) {
    if (!node.domain) continue;
    if (!model.domains.has(node.domain))
      problems.push(`节点 ${node.id} 引用未知领域 ${node.domain}`);
    const parent = model.nodes.get(node.parent);
    if (parent && declaredDomain(model.nodes, parent.id))
      problems.push(`节点 ${node.id} 与祖先节点重复声明领域`);
  }
  if (!diagram.domains.length) return problems;
  for (const node of diagram.nodes) {
    if (model.children.has(node.id)) continue;
    if (node.kind !== NodeKind.EXTERNAL && !model.domainOf.has(node.id))
      problems.push(`节点 ${node.id} 未归属领域`);
  }
  return problems;
}

function validateEdge(model: DiagramModel, edge: DiagramEdge): string[] {
  const problems: string[] = [];
  if (edge.source === edge.target) problems.push(`连线 ${edge.id} 首尾相同`);
  for (const end of [edge.source, edge.target]) {
    const node = model.nodes.get(end);
    if (!node || isContainer(node)) problems.push(`连线 ${edge.id} 的端点 ${end} 不是叶子节点`);
  }
  return problems;
}

function validateFlow(model: DiagramModel, flow: Flow): string[] {
  const problems: string[] = [];
  const label = `链路「${flow.title || flow.id}」`;
  if (!flow.id || !flow.title || !flow.steps.length) problems.push(`${label}缺少 ID、标题或步骤`);
  for (const [index, step] of flow.steps.entries()) {
    const stepLabel = `${label}第 ${index + 1} 步`;
    if (!step.title) problems.push(`${stepLabel}缺少标题`);
    if (!step.nodes.length && !step.edges.length) problems.push(`${stepLabel}未引用任何节点或连线`);
    for (const id of step.nodes)
      if (!model.nodes.has(id)) problems.push(`${stepLabel}引用未知节点 ${id}`);
    for (const id of step.edges)
      if (!model.edges.has(id)) problems.push(`${stepLabel}引用未知连线 ${id}`);
  }
  return problems;
}
