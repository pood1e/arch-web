#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, relative, resolve, sep } from "node:path";
import { createServer } from "vite";

const ROOT = resolve(import.meta.dirname, "..");

const [, , command = "help", ...rest] = process.argv;

switch (command) {
  case "check":
    await cmdCheck(rest);
    break;
  case "export":
    await cmdExport(rest);
    break;
  case "scaffold":
    cmdScaffold(rest);
    break;
  case "schema":
    execFileSync("node", [resolve(ROOT, "scripts/generate-schemas.mjs")], { stdio: "inherit" });
    break;
  default:
    printHelp();
    process.exit(command === "help" || command === "-h" || command === "--help" ? 0 : 1);
}

function printHelp() {
  console.log(`arch-web CLI

用法:
  arch-web check [dataDir]                        校验数据目录中的所有结构图、示意图与演进路线
  arch-web export [dataDir] [-o out.html]         打包为完全独立的单文件静态 HTML（支持双击 file:// 打开）
  arch-web scaffold <dir> [--type <template>]     生成最小可用模板（architecture | principle | explainer）
  arch-web schema                                 从 Proto 重新派生 schemas/*.schema.json
`);
}

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === "-o" || token === "--out") flags.out = args[++i];
    else if (token === "-t" || token === "--type" || token === "--template") flags.type = args[++i];
    else if (token.startsWith("--out=")) flags.out = token.slice("--out=".length);
    else if (token.startsWith("--type=")) flags.type = token.slice("--type=".length);
    else if (token.startsWith("--template=")) flags.type = token.slice("--template=".length);
    else if (!token.startsWith("-")) positional.push(token);
  }
  return { positional, flags };
}

function collectDataFiles(dataDir) {
  const fragments = {};
  const figures = {};
  const migrations = {};
  const prefix = "/";

  const walk = (dir, relBase) => {
    for (const entry of readdirSync(dir)) {
      if (entry.startsWith(".")) continue;
      const full = resolve(dir, entry);
      const rel = relBase ? `${relBase}/${entry}` : entry;
      const stat = statSync(full);
      if (stat.isDirectory()) {
        walk(full, rel);
      } else if (entry.endsWith(".json")) {
        const key = `${prefix}${rel}`;
        if (!relBase) migrations[key] = readFileSync(full, "utf8");
        else fragments[key] = readFileSync(full, "utf8");
      } else if (entry.endsWith(".mmd") && relBase && !relBase.includes("/")) {
        figures[`${prefix}${rel}`] = readFileSync(full, "utf8");
      }
    }
  };

  walk(dataDir, "");
  return { files: { fragments, figures, migrations }, prefix };
}

async function runValidation(dataDir) {
  if (!existsSync(dataDir) || !statSync(dataDir).isDirectory()) {
    console.error(`数据目录不存在：${dataDir}`);
    process.exit(1);
  }

  const server = await createServer({
    root: ROOT,
    logLevel: "error",
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const [{ indexData }, { validateCatalog }, { ICONS }] = await Promise.all([
      server.ssrLoadModule("/src/model/catalog.ts"),
      server.ssrLoadModule("/src/model/validate.ts"),
      server.ssrLoadModule("/src/lib/icons.ts"),
    ]);
    const { files, prefix } = collectDataFiles(dataDir);
    const catalog = indexData(files, prefix);
    const report = validateCatalog(catalog);

    // 补充检查未命中预设图标键的节点，作为温和提示
    for (const [pageId, model] of report.diagrams) {
      for (const node of model.nodes.values()) {
        if (!node.icon) continue;
        const norm = node.icon
          .trim()
          .toLowerCase()
          .replace(/[_\s]+/g, "-");
        if (!(norm in ICONS)) {
          report.issues.push({
            level: "warning",
            page: pageId,
            message: `节点 ${node.id} 的图标 "${node.icon}" 不在内置表内，渲染时将按节点类型使用默认图标`,
          });
        }
      }
    }

    return { catalog, report };
  } finally {
    await server.close();
  }
}

async function cmdCheck(args) {
  const { positional } = parseFlags(args);
  const dataDir = resolve(positional[0] || process.env.ARCH_DATA || resolve(ROOT, "example"));
  const { catalog, report } = await runValidation(dataDir);

  console.log(`校验目录：${dataDir}`);
  console.log(
    `页面统计：${catalog.diagrams.length} 张结构图 · ${catalog.explainers.length} 组示意图 · ${catalog.migrations.length} 条演进路线`,
  );

  for (const [id, model] of report.diagrams) {
    console.log(
      `  [diagram] ${id}「${model.title}」: ${model.nodes.size} 节点, ${model.edges.size} 连线, ${model.flows.length} 链路, ${model.domains.size} 领域`,
    );
  }

  const errors = report.issues.filter((i) => i.level === "error");
  const warnings = report.issues.filter((i) => i.level === "warning");

  for (const w of warnings) console.warn(`  [WARN] ${w.page}: ${w.message}`);
  for (const e of errors) console.error(`  [ERR]  ${e.page}: ${e.message}`);

  if (errors.length) {
    console.error(`\n校验失败：发现 ${errors.length} 个错误。`);
    process.exit(1);
  }
  console.log(`\n校验通过${warnings.length ? `（含 ${warnings.length} 条提示）` : ""}。`);
}

async function cmdExport(args) {
  const { positional, flags } = parseFlags(args);
  const dataDir = resolve(positional[0] || process.env.ARCH_DATA || resolve(ROOT, "example"));
  const { report } = await runValidation(dataDir);
  const errors = report.issues.filter((i) => i.level === "error");
  if (errors.length) {
    for (const e of errors) console.error(`[ERR] ${e.page}: ${e.message}`);
    console.error(`\n数据校验未通过，已终止导出。`);
    process.exit(1);
  }

  const defaultOut = resolve(ROOT, "dist", `${basename(dataDir)}.html`);
  const outFile = resolve(flags.out || defaultOut);
  const tmpDir = resolve(ROOT, ".arch-export-tmp");
  rmSync(tmpDir, { recursive: true, force: true });

  console.log(`正在打包静态单文件 HTML：${dataDir} -> ${outFile}`);
  try {
    execFileSync("npx", ["vite", "build"], {
      cwd: ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        ARCH_DATA: dataDir,
        ARCH_SINGLEFILE: "1",
        ARCH_OUT_DIR: tmpDir,
      },
    });
    const built = resolve(tmpDir, "index.html");
    if (!existsSync(built)) throw new Error("未找到打包产物 index.html");
    mkdirSync(dirname(outFile), { recursive: true });
    copyFileSync(built, outFile);
    const sizeKb = (statSync(outFile).size / 1024).toFixed(1);
    console.log(`\n导出成功：${outFile} (${sizeKb} KB)`);
    console.log("可直接用浏览器双击打开（支持 file:// 离线交互）。");
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function cmdScaffold(args) {
  const { positional, flags } = parseFlags(args);
  const target = positional[0];
  if (!target) {
    console.error(
      "请指定目标目录，例如：npm run scaffold -- ./my-diagrams/inference --type principle",
    );
    process.exit(1);
  }
  const type = flags.type || "principle";
  const dir = resolve(target);
  mkdirSync(dir, { recursive: true });
  const schemaRel = (name) =>
    relative(dir, resolve(ROOT, "schemas", name))
      .split(sep)
      .join("/");

  if (type === "explainer") {
    writeFileSync(
      resolve(dir, "explainer.json"),
      `${JSON.stringify(
        {
          $schema: schemaRel("explainer.schema.json"),
          title: "核心流程示意图",
          description: "用时序图和状态机描述系统关键机制。",
          figures: [
            {
              title: "请求处理时序",
              description: "客户端请求经过网关、业务服务与存储的交互顺序。",
              source: "sequence.mmd",
            },
          ],
        },
        null,
        2,
      )}\n`,
    );
    writeFileSync(
      resolve(dir, "sequence.mmd"),
      `sequenceDiagram
  autonumber
  actor Client as 客户端
  participant API as 业务服务
  participant DB as 数据库
  Client->>API: 发起请求
  API->>DB: 写入记录
  DB-->>API: 返回结果
  API-->>Client: 响应 200 OK
`,
    );
    console.log(`已创建示意图模板：${dir}`);
    return;
  }

  if (type === "architecture") {
    writeFileSync(
      resolve(dir, "diagram.json"),
      `${JSON.stringify(
        {
          $schema: schemaRel("diagram.schema.json"),
          title: "系统架构图",
          subtitle: "分层系统架构与核心依赖",
          direction: "LAYOUT_DIRECTION_TOP_DOWN",
          nodes: [
            {
              id: "user",
              kind: "NODE_KIND_EXTERNAL",
              title: "用户",
              subtitle: "Web / App",
              icon: "user",
            },
            {
              id: "cluster",
              kind: "NODE_KIND_ZONE",
              title: "生产集群",
              subtitle: "Kubernetes",
              icon: "kubernetes",
              tier: 1,
            },
            {
              id: "gateway",
              parent: "cluster",
              kind: "NODE_KIND_SERVICE",
              title: "API 网关",
              subtitle: "鉴权 · 限流",
              icon: "gateway",
            },
            {
              id: "app",
              parent: "cluster",
              kind: "NODE_KIND_SERVICE",
              title: "核心服务",
              subtitle: "Go · gRPC",
              icon: "go",
            },
            {
              id: "db",
              parent: "cluster",
              kind: "NODE_KIND_STORE",
              title: "主数据库",
              subtitle: "PostgreSQL",
              icon: "postgresql",
            },
            {
              id: "mq",
              parent: "cluster",
              kind: "NODE_KIND_QUEUE",
              title: "事件总线",
              subtitle: "NATS",
              icon: "nats",
            },
          ],
          edges: [
            { source: "user", target: "gateway", kind: "EDGE_KIND_CALL", label: "HTTPS" },
            { source: "gateway", target: "app", kind: "EDGE_KIND_CALL", label: "gRPC" },
            { source: "app", target: "db", kind: "EDGE_KIND_DATA", label: "SQL 读写" },
            { source: "app", target: "mq", kind: "EDGE_KIND_EVENT", label: "发布事件" },
          ],
        },
        null,
        2,
      )}\n`,
    );
    console.log(`已创建架构图模板：${dir}`);
    return;
  }

  writeFileSync(
    resolve(dir, "diagram.json"),
    `${JSON.stringify(
      {
        $schema: schemaRel("diagram.schema.json"),
        title: "核心原理图",
        subtitle: "从输入到输出的完整数据流与分支决策",
        direction: "LAYOUT_DIRECTION_LEFT_RIGHT",
        nodes: [
          {
            id: "input",
            kind: "NODE_KIND_EXTERNAL",
            title: "请求输入",
            subtitle: "Query / Payload",
            icon: "client",
          },
          {
            id: "pipeline",
            kind: "NODE_KIND_ZONE",
            title: "处理引擎",
            subtitle: "核心执行管线",
            icon: "workflow",
          },
          {
            id: "parse",
            parent: "pipeline",
            kind: "NODE_KIND_STEP",
            title: "解析与校验",
            subtitle: "提取关键特征",
            icon: "filter",
          },
          {
            id: "hit",
            parent: "pipeline",
            kind: "NODE_KIND_DECISION",
            title: "缓存命中？",
            subtitle: "查热数据索引",
            icon: "decision",
          },
          {
            id: "cache",
            parent: "pipeline",
            kind: "NODE_KIND_STORE",
            title: "高速缓存",
            subtitle: "内存 LRU",
            icon: "cache",
            tags: ["<1ms"],
          },
          {
            id: "compute",
            parent: "pipeline",
            kind: "NODE_KIND_STEP",
            title: "核心计算",
            subtitle: "回源并计算结果",
            icon: "cpu",
          },
          {
            id: "output",
            kind: "NODE_KIND_EXTERNAL",
            title: "结果输出",
            subtitle: "流式 / 同步返回",
            icon: "rocket",
          },
        ],
        edges: [
          { source: "input", target: "parse", kind: "EDGE_KIND_CALL", label: "输入" },
          { source: "parse", target: "hit", kind: "EDGE_KIND_CALL", label: "查键" },
          { source: "hit", target: "cache", kind: "EDGE_KIND_DATA", label: "命中读取" },
          { source: "hit", target: "compute", kind: "EDGE_KIND_CALL", label: "未命中" },
          { source: "compute", target: "cache", kind: "EDGE_KIND_FEEDBACK", label: "回填缓存" },
          { source: "cache", target: "output", kind: "EDGE_KIND_DATA", label: "快速返回" },
          { source: "compute", target: "output", kind: "EDGE_KIND_DATA", label: "计算返回" },
        ],
        flows: [
          {
            id: "fast-path",
            title: "缓存命中快路径",
            description: "热请求直接命中缓存返回，跳过重计算。",
            steps: [
              {
                title: "解析请求",
                description: "校验参数并提取缓存键。",
                nodes: ["input", "parse"],
                edges: ["input->parse"],
              },
              {
                title: "命中读取并返回",
                description: "从内存缓存直接读取并输出响应。",
                nodes: ["hit", "cache", "output"],
                edges: ["parse->hit", "hit->cache", "cache->output"],
              },
            ],
          },
        ],
      },
      null,
      2,
    )}\n`,
  );
  console.log(`已创建原理图模板：${dir}`);
}
