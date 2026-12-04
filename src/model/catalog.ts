import { fromJsonString } from "@bufbuild/protobuf";
import { MigrationSchema } from "@/gen/arch/v1/migration_pb";
import { stripJsonSchema } from "@/model/json";

/** 数据目录中的文件，键为相对前缀的路径。 */
export interface DataFiles {
  fragments: Readonly<Record<string, string>>;
  figures: Readonly<Record<string, string>>;
  migrations: Readonly<Record<string, string>>;
}

export interface DiagramSource {
  id: string;
  fragments: Record<string, string>;
}

export interface ExplainerSource {
  id: string;
  manifests: Record<string, string>;
  sources: Record<string, string>;
}

export interface MigrationSource {
  id: string;
  source: string;
  baseline: string;
  target: string;
}

export interface Page {
  id: string;
  kind: "diagram" | "explainer" | "migration";
}

export interface CatalogIndex {
  diagrams: DiagramSource[];
  explainers: ExplainerSource[];
  migrations: MigrationSource[];
  pages: Page[];
}

/**
 * 按数据目录前缀索引结构图、示意图页与迁移路线。
 * 顺序：迁移路线按 ID 排序连同其起点与终点在前，其余页面按目录名排序在后。
 */
export function indexData(files: DataFiles, prefix: string): CatalogIndex {
  const fragments = byDirectory(files.fragments, prefix);
  const figures = byDirectory(files.figures, prefix);
  const directories = new Set([...fragments.keys(), ...figures.keys()]);
  const kindOf = (id: string): Page["kind"] => (figures.has(id) ? "explainer" : "diagram");
  const migrations = Object.entries(files.migrations)
    .map(([path, source]) => ({
      id: path.slice(prefix.length, -".json".length),
      source,
      ...endpoints(source),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const clashes = migrations.filter((migration) => directories.has(migration.id));
  if (clashes.length)
    throw new Error(`迁移路线与页面目录重名：${clashes.map(({ id }) => id).join("、")}`);

  const pages: Page[] = [];
  const place = (id: string, kind: Page["kind"]) => {
    if (!pages.some((page) => page.id === id)) pages.push({ id, kind });
  };
  const placeEndpoint = (id: string) => {
    if (directories.has(id) && kindOf(id) === "diagram") place(id, "diagram");
  };
  for (const migration of migrations) {
    placeEndpoint(migration.baseline);
    place(migration.id, "migration");
    placeEndpoint(migration.target);
  }
  for (const id of [...directories].sort()) place(id, kindOf(id));
  const ids = (kind: Page["kind"]) =>
    pages.filter((page) => page.kind === kind).map(({ id }) => id);
  return {
    diagrams: ids("diagram").map((id) => ({ id, fragments: fragments.get(id) ?? {} })),
    explainers: ids("explainer").map((id) => ({
      id,
      manifests: fragments.get(id) ?? {},
      sources: Object.fromEntries(
        Object.entries(figures.get(id) ?? {}).map(([path, code]) => [
          path.slice(path.lastIndexOf("/") + 1),
          code,
        ]),
      ),
    })),
    migrations,
    pages,
  };
}

function byDirectory(files: Readonly<Record<string, string>>, prefix: string) {
  const groups = new Map<string, Record<string, string>>();
  for (const [path, source] of Object.entries(files)) {
    const id = path.slice(prefix.length).split("/")[0];
    groups.set(id, { ...groups.get(id), [path]: source });
  }
  return groups;
}

function endpoints(source: string): { baseline: string; target: string } {
  try {
    const { baseline, target } = fromJsonString(MigrationSchema, stripJsonSchema(source));
    return { baseline, target };
  } catch {
    return { baseline: "", target: "" };
  }
}
