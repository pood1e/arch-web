import type { CatalogIndex, DiagramSource, ExplainerSource } from "@/model/catalog";
import { Change, type DiagramModel, isContainer, parseDiagram } from "@/model/diagram";
import { parseExplainer } from "@/model/explainer";
import { parseMigration } from "@/model/migration";
import { viewOf } from "@/model/views";

export interface ValidationIssue {
  level: "error" | "warning";
  page: string;
  message: string;
}

export interface ValidationReport {
  diagrams: Map<string, DiagramModel>;
  issues: ValidationIssue[];
}

/**
 * 校验整套数据目录：严格解析所有图、示意图与迁移路线，并执行可读性检查。
 * 供单测与 CLI 共用。
 */
export function validateCatalog(catalog: CatalogIndex): ValidationReport {
  const issues: ValidationIssue[] = [];
  const diagrams = new Map<string, DiagramModel>();

  for (const item of catalog.diagrams) {
    validateDiagramSource(item, diagrams, issues);
  }
  for (const item of catalog.explainers) {
    validateExplainerSource(item, issues);
  }
  for (const item of catalog.migrations) {
    try {
      const migration = parseMigration(item.source, (id) => diagrams.get(id));
      for (const node of migration.target.nodes.values()) {
        if (
          !isContainer(node) &&
          !migration.baseline.nodes.has(node.id) &&
          node.change === Change.UNSPECIFIED
        ) {
          issues.push({
            level: "error",
            page: item.id,
            message: `终点图新增节点 ${node.id} 未标记 change`,
          });
        }
      }
    } catch (error) {
      issues.push({
        level: "error",
        page: item.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { diagrams, issues };
}

function validateDiagramSource(
  item: DiagramSource,
  diagrams: Map<string, DiagramModel>,
  issues: ValidationIssue[],
) {
  let model: DiagramModel;
  try {
    model = parseDiagram(item.fragments);
    diagrams.set(item.id, model);
  } catch (error) {
    issues.push({
      level: "error",
      page: item.id,
      message: error instanceof Error ? error.message : String(error),
    });
    return;
  }

  if (model.domains.size > 0) {
    for (const scope of ["", ...model.domains.keys()]) {
      const leaves = [...viewOf(model, scope).model.nodes.values()].filter(
        (node) => !isContainer(node),
      );
      if (leaves.length > 30) {
        issues.push({
          level: "error",
          page: item.id,
          message: `视图「${scope || "总览"}」包含 ${leaves.length} 个叶子节点（建议不超过 30 个）`,
        });
      }
    }
  }

  const connected = new Set(
    [...model.edges.values()].flatMap((edge) => [edge.source, edge.target]),
  );
  for (const node of model.nodes.values()) {
    if (!isContainer(node) && !connected.has(node.id)) {
      issues.push({
        level: "warning",
        page: item.id,
        message: `孤立节点 ${node.id}（${node.title}）没有任何连线`,
      });
    }
  }
}

function validateExplainerSource(item: ExplainerSource, issues: ValidationIssue[]) {
  try {
    parseExplainer(item.manifests, item.sources);
  } catch (error) {
    issues.push({
      level: "error",
      page: item.id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
