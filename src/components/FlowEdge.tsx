import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";
import clsx from "clsx";
import type { ArchFlowEdge } from "@/graph/elements";

export function FlowEdge({
  id,
  data,
  style,
  markerEnd,
  markerStart,
  label,
  interactionWidth = 18,
}: EdgeProps<ArchFlowEdge>) {
  if (!data) return null;
  const { route, focused } = data;

  return (
    <>
      <BaseEdge
        id={id}
        path={route.path}
        style={style}
        markerEnd={markerEnd}
        markerStart={markerStart}
        interactionWidth={interactionWidth}
      />
      {focused && (
        <path
          d={route.path}
          fill="none"
          stroke={style?.stroke}
          strokeWidth={2.6}
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="arch-edge-animated pointer-events-none opacity-85"
        />
      )}
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${route.label.x}px, ${route.label.y}px)`,
              pointerEvents: "none",
            }}
            className={clsx(
              "nodrag nopan max-w-[190px] truncate rounded-md border px-1.5 py-0.5 text-[10.5px] leading-tight transition-all duration-150",
              focused
                ? "z-30 border-primary/50 bg-card font-semibold text-foreground shadow-sm"
                : "z-10 border-border/80 bg-card/92 font-medium text-foreground/80",
            )}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
