import { create } from "@bufbuild/protobuf";
import { NodeSchema } from "@/gen/arch/v1/diagram_pb";
import { type DiagramModel, type DiagramNode, DomainCategory, NodeKind } from "@/model/diagram";

interface Group {
  id: string;
  title: string;
  subtitle: string;
  description: string;
}

const NORTH: Group = {
  id: "overview/external-north",
  title: "外部系统 · 上游",
  subtitle: "调用方",
  description: "系统边界之外、发起调用的用户与外部系统。",
};
const SOUTH: Group = {
  id: "overview/external-south",
  title: "外部系统 · 下游",
  subtitle: "被调用方",
  description: "系统边界之外、被本系统调用的渠道、服务或设备。",
};
const CATEGORIES: Record<DomainCategory, Group | undefined> = {
  [DomainCategory.UNSPECIFIED]: undefined,
  [DomainCategory.CORE]: {
    id: "overview/core",
    title: "核心领域",
    subtitle: "主链路",
    description: "生产必需、承载核心职责的领域。",
  },
  [DomainCategory.OPTIONAL]: {
    id: "overview/optional",
    title: "可选领域",
    subtitle: "按需部署",
    description: "按需启用的增强或扩展领域。",
  },
  [DomainCategory.DEVELOPMENT]: {
    id: "overview/development",
    title: "研发领域",
    subtitle: "非生产",
    description: "测试与研发支撑环境。",
  },
};
const ORDER = [NORTH, ...Object.values(CATEGORIES).flatMap((group) => group ?? []), SOUTH];

/**
 * 领域总览分组框：领域按分类、顶层外部系统按 tier 分为上游与下游；
 * 分组框的 tier 取成员最小值，继续参与主轴分区。
 */
export function groupOverview(
  source: DiagramModel,
  nodes: Map<string, DiagramNode>,
): Map<string, DiagramNode> {
  const assigned = new Map<string, Group>();
  for (const node of nodes.values()) {
    if (node.parent) continue;
    const domain = source.domains.get(node.id);
    const group = domain ? CATEGORIES[domain.category] : node.tier > 0 ? SOUTH : NORTH;
    if (group) assigned.set(node.id, group);
  }
  const activeGroups = new Set<Group>();
  const grouped = new Map<string, DiagramNode>();
  for (const group of ORDER) {
    const tiers = [...assigned]
      .filter(([, member]) => member === group)
      .map(([id]) => nodes.get(id)?.tier ?? 0);
    // 同一分类跨越多个架构层时保留顶层分层，避免单一外框压平不同层级。
    if (!tiers.length || new Set(tiers).size > 1) continue;
    activeGroups.add(group);
    grouped.set(
      group.id,
      create(NodeSchema, {
        id: group.id,
        kind: NodeKind.GROUP,
        title: group.title,
        subtitle: group.subtitle,
        icon: "group",
        description: group.description,
        tier: tiers[0],
      }),
    );
  }
  for (const node of nodes.values()) {
    const group = assigned.get(node.id);
    grouped.set(node.id, group && activeGroups.has(group) ? { ...node, parent: group.id } : node);
  }
  return grouped;
}
