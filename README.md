# arch-web

将 Proto JSON 与 Mermaid 描述的数据渲染为高可读交互式逻辑图、架构图、原理图与演进路线站点，支持构建部署与离线单文件 HTML 静态导出。

## 核心能力

- **通用逻辑图与架构图（`arch.v1.Diagram`）**：支持自上而下（分层架构）与自左向右（原理图、数据流、流水线）双向布局，基于 ELK 分层端口分配生成平滑贝塞尔连线与自适应卡片尺寸。
- **丰富的语义建模**：提供边界（`ZONE`）、分层（`LAYER`）、分组（`GROUP`）三类容器与服务、存储、队列、制品、外部、步骤、分支七类叶子节点，以及调用、数据、事件、配置、反馈五类连线。
- **交互式核心链路漫游（`Flow`）**：在图上按有序步骤高亮路径、展示步骤编号与原理解说，支持键盘方向键翻步。
- **领域总览与下钻**：声明 `domains` 后自动生成分类总览与单领域视图，合并跨领域连线并支持双击下钻。
- **Mermaid 示意图页（`arch.v1.Explainer`）**：渲染时序、状态、指标等图表，跟随站点主题，支持源码查看、SVG 下载与全屏缩放预览。
- **演进路线页（`arch.v1.Migration`）**：串联起点与终点图，按阶段展示交付与下线节点并双向定位。
- **静态导出**：支持 CLI 一键打包完整站点为离线单文件 HTML（支持 `file://` 直接打开），画布工具栏亦支持单图即时导出交互式 HTML、矢量 SVG 与高清 PNG。

## 数据目录约定

数据目录默认指向 [example](example)，构建或预览时可通过 `ARCH_DATA` 或 CLI 参数指定其他目录。每个一级子目录为一个页面，根目录 `*.json` 为演进路线：

| 路径 | 模型 | 内容 |
| --- | --- | --- |
| `<目录>/**/*.json` | `arch.v1.Diagram` | 结构图、架构图或原理图，多文件按路径顺序以 Protobuf 语义合并 |
| `<目录>/*.mmd` + `<目录>/*.json` | Mermaid + `arch.v1.Explainer` | 示意图页，JSON 清单声明顺序、标题与说明 |
| `<ID>.json` | `arch.v1.Migration` | 演进路线，`baseline` 与 `target` 指向两张图的目录名 |

数据模型以 `proto/arch/v1/*.proto` 为唯一真理源，派生的 JSON Schema 位于 `schemas/`，供编辑器补全与校验使用。

最小可用原理图只需声明 `title`、`nodes` 与 `edges`（`edges[].kind` 缺省为 `EDGE_KIND_CALL`，`nodes[].icon` 缺省按节点类型自动分配）：

```json
{
  "$schema": "../../schemas/diagram.schema.json",
  "title": "缓存读写原理",
  "direction": "LAYOUT_DIRECTION_LEFT_RIGHT",
  "nodes": [
    { "id": "client", "kind": "NODE_KIND_EXTERNAL", "title": "调用方" },
    { "id": "hit", "kind": "NODE_KIND_DECISION", "title": "命中缓存？" },
    { "id": "cache", "kind": "NODE_KIND_STORE", "title": "Redis", "icon": "redis" },
    { "id": "db", "kind": "NODE_KIND_STORE", "title": "PostgreSQL", "icon": "postgresql" }
  ],
  "edges": [
    { "source": "client", "target": "hit", "label": "查询" },
    { "source": "hit", "target": "cache", "kind": "EDGE_KIND_DATA", "label": "命中返回" },
    { "source": "hit", "target": "db", "kind": "EDGE_KIND_DATA", "label": "未命中回源" },
    { "source": "db", "target": "cache", "kind": "EDGE_KIND_FEEDBACK", "label": "回填缓存" }
  ]
}
```

## 快速使用

```bash
npm ci

# 创建新图目录骨架（支持 principle | architecture | explainer）
npm run scaffold -- ./my-data/cache-flow --type principle

# 校验数据目录（结构、引用、领域与链路）
npm run check -- ./my-data

# 本地预览
ARCH_DATA=./my-data npm run dev

# 导出为独立离线单文件 HTML（双击即可在浏览器交互浏览）
npm run export -- ./my-data -o ./dist/cache-flow.html
```

## 容器化构建

经 `data` 构建上下文传入数据目录，先运行校验与测试再由 Nginx 提供静态服务：

```bash
docker buildx build --build-context data=docs/architecture --tag architecture \
  "https://github.com/pood1e/arch-web.git#<提交>"
```

## 代码导航

| 路径 | 职责 |
| --- | --- |
| `proto/arch/v1` | 图表、示意图与演进路线 Proto 定义 |
| `schemas` | 由 Proto 自动派生的 Draft 2020-12 JSON Schema |
| `scripts` | CLI 工具（`check` / `export` / `scaffold` / `schema`） |
| `src/model` | Proto 解析、片段合并、索引、领域投影与通用校验 |
| `src/layout` | 动态尺寸估算、双向 ELK 布局与贝塞尔连线路由 |
| `src/graph` | React Flow 元素生成、链路漫游与搜索高亮 |
| `src/components` | 画布、语义节点、链路漫游条、领域胶囊、详情栏、示意图与迁移视图 |
| `src/lib` | 图标表、Mermaid 渲染及 PNG / SVG / 交互式 HTML 导出 |
| `example` | 完整示例（现状/目标架构、迁移路线、下单逻辑图、LLM 推理原理图、Mermaid 示意图） |
| `e2e` | Playwright 端到端测试 |

## 开发命令

```bash
npm run dev        # 本地开发服务
npm run schema     # 从 Proto 重新生成 JSON Schema
npm run lint       # buf lint 与 Biome 检查
npm run typecheck  # TypeScript 类型检查
npm test           # Vitest 单元测试
npm run test:e2e   # Playwright 端到端测试
npm run build      # 生产构建
npm run build:html # 单文件静态 HTML 导出
```

## 许可证

[MIT](LICENSE)。`src/assets/brands` 中的上游品牌资源遵循各自许可，见 [来源记录](src/assets/brands/README.md)。
