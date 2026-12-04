import ELK, { type ElkNode, type LayoutOptions } from "elkjs/lib/elk-api.js";
import elkWorkerUrl from "elkjs/lib/elk-worker.min.js?url";

/** Web 运行时优先使用 Web Worker 计算布局，避免阻塞主线程。 */
export async function runElk(graph: ElkNode, options: LayoutOptions): Promise<ElkNode> {
  const elk = new ELK({ workerUrl: elkWorkerUrl, defaultLayoutOptions: options });
  try {
    return await elk.layout(graph);
  } finally {
    elk.terminateWorker();
  }
}
