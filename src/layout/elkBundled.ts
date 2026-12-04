import ELK, { type ElkNode, type LayoutOptions } from "elkjs/lib/elk.bundled.js";

/** 单文件 HTML / file:// / Node 环境直接使用内联 ELK 引擎，无外部 Worker 依赖。 */
export async function runElk(graph: ElkNode, options: LayoutOptions): Promise<ElkNode> {
  const elk = new ELK({ defaultLayoutOptions: options });
  return elk.layout(graph);
}
