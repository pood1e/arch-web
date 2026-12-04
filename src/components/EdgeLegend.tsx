import { useMemo } from "react";
import { ChangeBadge } from "@/components/ChangeBadge";
import { EDGE_KIND_LABELS, edgeColor, edgeDash } from "@/graph/elements";
import { Change, type DiagramModel, EdgeKind } from "@/model/diagram";

const ORDERED_KINDS = [
  EdgeKind.CALL,
  EdgeKind.DATA,
  EdgeKind.EVENT,
  EdgeKind.CONFIG,
  EdgeKind.FEEDBACK,
];

/** 动态按需图例：只展示当前视图中实际出现的连线类型与节点变更状态。 */
export function EdgeLegend({ model }: { model: DiagramModel }) {
  const { edgeKinds, changes } = useMemo(() => {
    const presentEdges = new Set([...model.edges.values()].map((e) => e.kind));
    const presentChanges = new Set<Change>(
      [...model.nodes.values()].map((n) => n.change).filter((c) => c !== Change.UNSPECIFIED),
    );
    return {
      edgeKinds: ORDERED_KINDS.filter((kind) => presentEdges.has(kind)),
      changes: ([Change.ADDED, Change.REWORKED] as Change[]).filter((c) => presentChanges.has(c)),
    };
  }, [model]);

  if (!edgeKinds.length && !changes.length) return null;

  return (
    <ul
      aria-label="图例"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border/90 bg-card/90 px-3 py-1.5 text-[11px] text-muted-foreground shadow-sm backdrop-blur"
    >
      {edgeKinds.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5">
          <svg width="20" height="8" aria-hidden className="shrink-0">
            <line
              x1="1"
              y1="4"
              x2="19"
              y2="4"
              stroke={edgeColor(kind)}
              strokeWidth="2"
              strokeDasharray={edgeDash(kind)}
            />
          </svg>
          <span>{EDGE_KIND_LABELS[kind]}</span>
        </li>
      ))}
      {changes.length > 0 && (
        <li className="flex items-center gap-1 border-border border-l pl-2.5">
          {changes.map((c) => (
            <ChangeBadge key={c} change={c} />
          ))}
        </li>
      )}
    </ul>
  );
}
