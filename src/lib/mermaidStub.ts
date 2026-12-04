export type Rendered = { svg: string; error?: undefined } | { svg?: undefined; error: string };

/** 单文件构建且数据目录无示意图时的零体积占位实现。 */
export async function renderMermaid(): Promise<Rendered[]> {
  return [];
}
