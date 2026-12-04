import { Play } from "lucide-react";
import { FloatingPanel, PanelItem } from "@/components/FloatingPanel";
import type { Focus } from "@/graph/highlight";
import type { DiagramView } from "@/model/views";

/** 核心链路清单：点击开启交互式分步高亮漫游。 */
export function FlowsPanel({
  view,
  focus,
  onFocus,
  onClose,
}: {
  view: DiagramView;
  focus: Focus;
  onFocus: (focus: Focus) => void;
  onClose: () => void;
}) {
  return (
    <FloatingPanel title="核心链路" onClose={onClose} className="w-80">
      {view.source.flows.map((flow) => {
        const active = focus?.type === "flow" && focus.id === flow.id;
        return (
          <PanelItem
            key={flow.id}
            active={active}
            onClick={() => {
              onFocus(active ? null : { type: "flow", id: flow.id, step: 0 });
              if (!active) onClose();
            }}
          >
            <div className="flex items-start gap-2">
              <Play className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{flow.title}</span>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-px text-[10px] text-muted-foreground">
                    {flow.steps.length} 步
                  </span>
                </div>
                {flow.description && (
                  <p className="mt-0.5 line-clamp-2 text-muted-foreground">{flow.description}</p>
                )}
              </div>
            </div>
          </PanelItem>
        );
      })}
    </FloatingPanel>
  );
}
